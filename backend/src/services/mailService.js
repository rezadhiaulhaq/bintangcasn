const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const MailComposer = require('nodemailer/lib/mail-composer');
const {
  getEffectiveSmtpConfig,
  getTransporter,
  escapeHtml,
  wrapEmailTemplate,
} = require('../utils/mailer');

let lastBaselineUidNext = null;
let lastNotifiedUidNext = null;
let isPollingInbox = false;

function createAppError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function ensureMailAuth(cfg, mode = 'imap') {
  if (mode === 'imap') {
    if (!cfg.imapUser || !cfg.imapPass) {
      throw createAppError(
        400,
        'Kredensial email Hostinger (support@bintangcasn.com & password) belum diisi. Isi terlebih dahulu di menu Pengaturan Email.'
      );
    }
  } else if (!cfg.user || !cfg.pass) {
    throw createAppError(
      400,
      'Kredensial SMTP Hostinger belum diisi. Isi email & password di menu Modul & Link GDrive atau Pengaturan Email.'
    );
  }
}

async function withImapClient(fn) {
  const cfg = await getEffectiveSmtpConfig();
  ensureMailAuth(cfg, 'imap');

  const client = new ImapFlow({
    host: cfg.imapHost || 'imap.hostinger.com',
    port: cfg.imapPort || 993,
    secure: (cfg.imapPort || 993) === 993,
    auth: {
      user: cfg.imapUser,
      pass: cfg.imapPass,
    },
    logger: false,
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 25000,
  });

  try {
    await client.connect();
    return await fn(client, cfg);
  } catch (err) {
    if (err.statusCode) throw err;
    const rawMsg = String(err.responseText || err.message || 'Koneksi IMAP gagal.');
    if (/auth|login|credentials|password/i.test(rawMsg)) {
      throw createAppError(401, 'Autentikasi IMAP Hostinger gagal. Periksa email & password Anda.');
    }
    throw createAppError(502, `Gagal terhubung ke server email Hostinger: ${rawMsg}`);
  } finally {
    await client.logout().catch(() => {});
  }
}

async function resolveFolders(client) {
  const list = await client.list();
  let inbox = 'INBOX';
  let sent = null;
  let trash = null;
  let drafts = null;

  for (const box of list) {
    const special = String(box.specialUse || '');
    const name = String(box.path || box.name || '');
    if (special === '\\Inbox' || /^inbox$/i.test(name)) {
      inbox = name;
    } else if (special === '\\Sent' || /^(inbox\.)?sent(\s*(items|messages))?$/i.test(name)) {
      if (!sent) sent = name;
    } else if (special === '\\Trash' || /^(inbox\.)?(trash|deleted(\s*(items|messages))?|bin)$/i.test(name)) {
      if (!trash) trash = name;
    } else if (special === '\\Drafts' || /^(inbox\.)?drafts?$/i.test(name)) {
      if (!drafts) drafts = name;
    }
  }

  return {
    inbox,
    sent: sent || 'Sent',
    trash: trash || 'Trash',
    drafts: drafts || 'Drafts',
    available: list.map((b) => ({
      path: b.path,
      name: b.name,
      specialUse: b.specialUse || null,
    })),
  };
}

function mapFolderKeyToPath(folders, folderKey = 'inbox') {
  const normalized = String(folderKey || 'inbox').toLowerCase();
  if (normalized === 'inbox') return { key: 'inbox', path: folders.inbox };
  if (normalized === 'sent') return { key: 'sent', path: folders.sent };
  if (normalized === 'trash') return { key: 'trash', path: folders.trash };
  if (normalized === 'drafts') return { key: 'drafts', path: folders.drafts };
  return { key: 'inbox', path: folders.inbox };
}

function formatAddresses(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && (item.address || item.name))
    .map((item) => ({
      name: String(item.name || '').trim(),
      address: String(item.address || '').trim(),
    }));
}

function hasAttachmentPart(structure) {
  if (!structure) return false;
  if (
    structure.disposition &&
    String(structure.disposition).toLowerCase() === 'attachment'
  ) {
    return true;
  }
  if (structure.dispositionParameters?.filename || structure.parameters?.name) {
    if (structure.type && !['text', 'multipart'].includes(String(structure.type).toLowerCase())) {
      return true;
    }
  }
  if (Array.isArray(structure.childNodes)) {
    return structure.childNodes.some((child) => hasAttachmentPart(child));
  }
  return false;
}

function sanitizeEmailHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<(iframe|object|embed|form|base)\b[^>]*>.*?<\/\1>/gis, '')
    .replace(/<(iframe|object|embed|form|base)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:');
}

async function listMessages({ folder = 'inbox', page = 1, limit = 25, search = '' } = {}) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(5, parseInt(limit, 10) || 25));
  const query = String(search || '').trim();

  return withImapClient(async (client, cfg) => {
    const folders = await resolveFolders(client);
    const target = mapFolderKeyToPath(folders, folder);

    let mailboxStatus = { messages: 0, unseen: 0 };
    try {
      mailboxStatus = await client.status(target.path, { messages: true, unseen: true });
    } catch {
      return {
        configured: true,
        account: cfg.imapUser,
        imapHost: cfg.imapHost,
        imapPort: cfg.imapPort,
        folder: target.key,
        mailboxPath: target.path,
        total: 0,
        unseen: 0,
        page: safePage,
        totalPages: 1,
        items: [],
      };
    }

    const lock = await client.getMailboxLock(target.path);
    try {
      const criteria = query
        ? { or: [{ subject: query }, { from: query }, { to: query }] }
        : { all: true };

      const uids = await client.search(criteria, { uid: true });
      const orderedUids = Array.isArray(uids) ? [...uids].reverse() : [];
      const total = orderedUids.length;
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const clampedPage = Math.min(safePage, totalPages);
      const start = (clampedPage - 1) * safeLimit;
      const pageUids = orderedUids.slice(start, start + safeLimit);

      const items = [];
      if (pageUids.length > 0) {
        for await (const msg of client.fetch(
          pageUids,
          {
            uid: true,
            envelope: true,
            flags: true,
            internalDate: true,
            size: true,
            bodyStructure: true,
          },
          { uid: true }
        )) {
          const envData = msg.envelope || {};
          const flags = msg.flags ? Array.from(msg.flags) : [];
          items.push({
            uid: msg.uid,
            messageId: envData.messageId || null,
            subject: envData.subject || '(Tanpa Subjek)',
            date: envData.date || msg.internalDate || null,
            from: formatAddresses(envData.from),
            to: formatAddresses(envData.to),
            seen: flags.includes('\\Seen'),
            flagged: flags.includes('\\Flagged'),
            hasAttachments: hasAttachmentPart(msg.bodyStructure),
            size: msg.size || 0,
          });
        }
        items.sort((a, b) => b.uid - a.uid);
      }

      let inboxUnseen = target.key === 'inbox' ? Number(mailboxStatus.unseen || 0) : 0;
      if (target.key !== 'inbox') {
        const inboxStat = await client.status(folders.inbox, { unseen: true }).catch(() => ({ unseen: 0 }));
        inboxUnseen = Number(inboxStat.unseen || 0);
      }

      return {
        configured: true,
        account: cfg.imapUser,
        imapHost: cfg.imapHost,
        imapPort: cfg.imapPort,
        folder: target.key,
        mailboxPath: target.path,
        total,
        unseen: Number(mailboxStatus.unseen || 0),
        inboxUnseen,
        page: clampedPage,
        totalPages,
        items,
      };
    } finally {
      lock.release();
    }
  });
}

async function getMessage({ folder = 'inbox', uid }) {
  const numericUid = parseInt(uid, 10);
  if (!numericUid || numericUid <= 0) {
    throw createAppError(400, 'UID email tidak valid.');
  }

  return withImapClient(async (client) => {
    const folders = await resolveFolders(client);
    const target = mapFolderKeyToPath(folders, folder);
    const lock = await client.getMailboxLock(target.path);

    try {
      const msg = await client.fetchOne(
        String(numericUid),
        { uid: true, source: true, flags: true, internalDate: true },
        { uid: true }
      );
      if (!msg || !msg.source) {
        throw createAppError(404, 'Email tidak ditemukan atau sudah dihapus.');
      }

      const flags = msg.flags ? Array.from(msg.flags) : [];
      if (!flags.includes('\\Seen')) {
        await client.messageFlagsAdd(String(numericUid), ['\\Seen'], { uid: true }).catch(() => {});
      }

      const parsed = await simpleParser(msg.source);
      const attachments = Array.isArray(parsed.attachments)
        ? parsed.attachments.map((att, idx) => ({
            index: idx,
            filename: att.filename || `lampiran-${idx + 1}`,
            contentType: att.contentType || 'application/octet-stream',
            size: att.size || (att.content ? att.content.length : 0),
          }))
        : [];

      const refs = Array.isArray(parsed.references)
        ? parsed.references
        : parsed.references
          ? [parsed.references]
          : [];

      return {
        uid: msg.uid,
        folder: target.key,
        messageId: parsed.messageId || null,
        inReplyTo: parsed.inReplyTo || null,
        references: refs,
        subject: parsed.subject || '(Tanpa Subjek)',
        date: parsed.date || msg.internalDate || null,
        from: formatAddresses(parsed.from?.value),
        to: formatAddresses(parsed.to?.value),
        cc: formatAddresses(parsed.cc?.value),
        replyTo: formatAddresses(parsed.replyTo?.value),
        seen: true,
        text: parsed.text || '',
        html: parsed.html ? sanitizeEmailHtml(parsed.html) : '',
        attachments,
      };
    } finally {
      lock.release();
    }
  });
}

async function getAttachment({ folder = 'inbox', uid, index }) {
  const numericUid = parseInt(uid, 10);
  const idx = parseInt(index, 10);
  if (!numericUid || numericUid <= 0 || Number.isNaN(idx) || idx < 0) {
    throw createAppError(400, 'Parameter lampiran tidak valid.');
  }

  return withImapClient(async (client) => {
    const folders = await resolveFolders(client);
    const target = mapFolderKeyToPath(folders, folder);
    const lock = await client.getMailboxLock(target.path);

    try {
      const msg = await client.fetchOne(String(numericUid), { uid: true, source: true }, { uid: true });
      if (!msg || !msg.source) {
        throw createAppError(404, 'Email tidak ditemukan.');
      }
      const parsed = await simpleParser(msg.source);
      const attachment = parsed.attachments?.[idx];
      if (!attachment) {
        throw createAppError(404, 'Lampiran tidak ditemukan.');
      }
      return {
        filename: attachment.filename || `lampiran-${idx + 1}`,
        contentType: attachment.contentType || 'application/octet-stream',
        content: attachment.content,
      };
    } finally {
      lock.release();
    }
  });
}

async function setMessageSeen({ folder = 'inbox', uid, seen = true }) {
  const numericUid = parseInt(uid, 10);
  if (!numericUid || numericUid <= 0) {
    throw createAppError(400, 'UID email tidak valid.');
  }

  return withImapClient(async (client) => {
    const folders = await resolveFolders(client);
    const target = mapFolderKeyToPath(folders, folder);
    const lock = await client.getMailboxLock(target.path);
    try {
      if (seen) {
        await client.messageFlagsAdd(String(numericUid), ['\\Seen'], { uid: true });
      } else {
        await client.messageFlagsRemove(String(numericUid), ['\\Seen'], { uid: true });
      }
      return { uid: numericUid, seen: Boolean(seen) };
    } finally {
      lock.release();
    }
  });
}

async function deleteMessage({ folder = 'inbox', uid }) {
  const numericUid = parseInt(uid, 10);
  if (!numericUid || numericUid <= 0) {
    throw createAppError(400, 'UID email tidak valid.');
  }

  return withImapClient(async (client) => {
    const folders = await resolveFolders(client);
    const target = mapFolderKeyToPath(folders, folder);
    const lock = await client.getMailboxLock(target.path);
    try {
      if (target.key === 'trash') {
        await client.messageDelete(String(numericUid), { uid: true });
        return { deletedPermanently: true };
      }
      await client.messageMove(String(numericUid), folders.trash, { uid: true });
      return { movedToTrash: true, trashFolder: folders.trash };
    } finally {
      lock.release();
    }
  });
}

async function sendDirectEmail({
  to,
  cc = '',
  subject,
  body,
  inReplyTo = '',
  references = '',
  attachments = [],
} = {}) {
  const cleanTo = String(to || '').trim();
  const cleanCc = String(cc || '').trim();
  const cleanSubject = String(subject || '').trim();
  const cleanBody = String(body || '').trim();

  if (!cleanTo) throw createAppError(400, 'Alamat email penerima wajib diisi.');
  if (!cleanSubject) throw createAppError(400, 'Subjek email wajib diisi.');
  if (!cleanBody) throw createAppError(400, 'Isi pesan email wajib diisi.');

  const { mailer, cfg } = await getTransporter();
  ensureMailAuth(cfg, 'smtp');

  const formattedParagraphs = cleanBody
    .split(/\r?\n\r?\n/)
    .map((para) => `<p style="margin:0 0 12px;">${escapeHtml(para).replace(/\r?\n/g, '<br/>')}</p>`)
    .join('');

  const html = wrapEmailTemplate(escapeHtml(cleanSubject), formattedParagraphs, cfg.user);

  const mailOptions = {
    from: cfg.from,
    replyTo: cfg.user,
    to: cleanTo,
    ...(cleanCc ? { cc: cleanCc } : {}),
    subject: cleanSubject,
    text: cleanBody,
    html,
    ...(inReplyTo ? { inReplyTo: String(inReplyTo).trim() } : {}),
    ...(references ? { references: String(references).trim() } : {}),
    ...(attachments.length > 0
      ? {
          attachments: attachments.map((file) => ({
            filename: file.originalname || file.filename || 'lampiran',
            content: file.buffer || file.content,
            contentType: file.mimetype || file.contentType,
          })),
        }
      : {}),
  };

  const info = await mailer.sendMail(mailOptions);

  // Best-effort append to Hostinger Sent folder so sent mail matches webmail
  if (cfg.imapUser && cfg.imapPass) {
    try {
      const rawBuffer = await new MailComposer(mailOptions).compile().build();
      await withImapClient(async (client) => {
        const folders = await resolveFolders(client);
        await client.append(folders.sent, rawBuffer, ['\\Seen']);
      });
    } catch (appendErr) {
      console.warn('IMAP append to Sent skipped:', appendErr.message);
    }
  }

  return {
    messageId: info.messageId || null,
    from: cfg.from,
    to: cleanTo,
  };
}

async function getInboxSummary() {
  const cfg = await getEffectiveSmtpConfig();
  if (!cfg.imapUser || !cfg.imapPass) {
    return {
      configured: false,
      account: cfg.user || '',
      smtpHost: cfg.host,
      smtpPort: cfg.port,
      imapHost: cfg.imapHost,
      imapPort: cfg.imapPort,
      unseen: 0,
      total: 0,
    };
  }

  return withImapClient(async (client, liveCfg) => {
    const folders = await resolveFolders(client);
    const stat = await client.status(folders.inbox, { messages: true, unseen: true, uidNext: true });
    return {
      configured: true,
      account: liveCfg.imapUser,
      from: liveCfg.from,
      smtpHost: liveCfg.host,
      smtpPort: liveCfg.port,
      imapHost: liveCfg.imapHost,
      imapPort: liveCfg.imapPort,
      unseen: Number(stat.unseen || 0),
      total: Number(stat.messages || 0),
      uidNext: Number(stat.uidNext || 0),
    };
  });
}

async function checkNewInboxMail(io) {
  if (!io || isPollingInbox) return;
  isPollingInbox = true;
  try {
    const cfg = await getEffectiveSmtpConfig();
    if (!cfg.imapUser || !cfg.imapPass) return;

    const summary = await getInboxSummary();
    const uidNext = Number(summary.uidNext || 0);
    if (!uidNext) return;

    if (lastBaselineUidNext === null) {
      lastBaselineUidNext = uidNext;
      lastNotifiedUidNext = uidNext;
      return;
    }

    if (uidNext > lastNotifiedUidNext) {
      lastNotifiedUidNext = uidNext;
      io.to('admin').emit('mail:new_inbox', {
        unseen: summary.unseen,
        total: summary.total,
        uidNext,
      });
    }
  } catch {
    // Silent background check so unreachable/unconfigured IMAP never disrupts jobs
  } finally {
    isPollingInbox = false;
  }
}

module.exports = {
  listMessages,
  getMessage,
  getAttachment,
  setMessageSeen,
  deleteMessage,
  sendDirectEmail,
  getInboxSummary,
  checkNewInboxMail,
};
