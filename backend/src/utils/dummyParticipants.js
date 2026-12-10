const DUMMY_NAMES = [
  'Aditya Pratama', 'Aulia Rahmawati', 'Bagus Santoso', 'Citra Dewi Lestari', 'Dimas Saputra',
  'Eka Putri Wulandari', 'Fajar Nugroho', 'Gita Permata Sari', 'Hendra Wijaya', 'Indah Kusumawardani',
  'Joko Susilo', 'Kartika Sari Devi', 'Lukman Hakim', 'Maya Anggraini', 'Nanda Kurniawan',
  'Oktavia Rahayu', 'Putra Mahendra', 'Qoriatul Hasanah', 'Rizky Ramadhan', 'Siti Nurhaliza',
  'Taufik Hidayat', 'Umi Kulsum', 'Vina Oktaviani', 'Wahyu Setiawan', 'Xenia Larasati',
  'Yoga Adi Pranata', 'Zahra Aulia Putri', 'Agung Budiarto', 'Bella Puspita', 'Cahyo Utomo',
  'Dina Maharani', 'Erlangga Putra', 'Fitriani Ningsih', 'Galih Permana', 'Hani Safitri',
  'Irfan Maulana', 'Jelita Kartini', 'Kevin Pangestu', 'Lia Amalia', 'Miftahul Huda',
  'Nadia Salsabila', 'Oki Prasetyo', 'Putri Ayu Lestari', 'Rama Aditya', 'Sari Rahmawati',
  'Teguh Wibowo', 'Ulfa Khairunnisa', 'Vero Ramadhan', 'Wulan Dari', 'Yusuf Habibi',
  'Zaki Mubarak', 'Anisa Fitri', 'Bayu Segara', 'Cindy Novitasari', 'Dedi Suryadi',
  'Elsa Mariska', 'Farhan Alamsyah', 'Gina Puspitasari', 'Hariyanto Putra', 'Intan Permatasari',
  'Jihan Fauziah', 'Kurnia Adi', 'Larasati Ningrum', 'Muhammad Iqbal', 'Novianti Rahman',
  'Oman Firmansyah', 'Puspita Anggraeni', 'Rafi Akbar', 'Shinta Melati', 'Tri Wahyuni',
  'Umar Alfaruq', 'Vira Damayanti', 'Wildan Syahputra', 'Yanti Marlina', 'Zulfikar Ardiansyah',
  'Arif Rahman Hakim', 'Bintang Permata', 'Chandra Kirana', 'Dewi Sartika', 'Edo Kurniawan',
  'Fanny Kusuma', 'Gilang Ramadhan', 'Helena Natalia', 'Ilham Akbar', 'Julia Puspita',
  'Krisna Murti', 'Lutfi Hakim', 'Mira Agustina', 'Naufal Azizi', 'Pratiwi Indah',
  'Reza Pahlevi', 'Salma Azzahra', 'Tariq Aziz', 'Uci Ramadhani', 'Vicky Hermawan',
  'Widya Astuti', 'Yogi Prasetya', 'Zainal Abidin', 'Afifah Nuraini', 'Bima Sakti Putra',
];

const DUMMY_PARTICIPANT_PROFILES = DUMMY_NAMES.map((fullName, idx) => {
  const slotIndex = idx + 1;
  let formationTrack = 'UMUM';
  if (slotIndex % 17 === 0) formationTrack = 'CUMLAUDE';
  else if (slotIndex % 49 === 0) formationTrack = 'DISABILITAS_PAPUA';
  return {
    slot_index: slotIndex,
    full_name: fullName,
    formation_track: formationTrack,
    is_active: true,
  };
});

async function ensureMasterDummyParticipants(DummyParticipantModel) {
  const existingCount = await DummyParticipantModel.count();
  if (existingCount >= DUMMY_PARTICIPANT_PROFILES.length) {
    return existingCount;
  }
  await DummyParticipantModel.bulkCreate(DUMMY_PARTICIPANT_PROFILES, {
    ignoreDuplicates: true,
  });
  return DummyParticipantModel.count();
}

module.exports = {
  DUMMY_PARTICIPANT_PROFILES,
  ensureMasterDummyParticipants,
};
