const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

// Exact Bintang Tryout CASN brand vector paths (viewBox 0 0 320 104)
const WORDMARK_BLUE_PATH =
  'M91.1 29.75C90.17 30.13 86.53 31.56 85.5 32.01C84.48 32.46 85.09 32.27 84.96 32.46C84.82 32.66 84.73 33.06 84.69 33.19L84.69 71.23L84.96 71.86C85.08 71.9 83.94 72.08 85.68 72.13C87.43 72.17 93.6 72.16 95.44 72.13C97.28 72.1 96.49 71.98 96.71 71.95L97.07 71.5L97.07 32.91C96.96 32.76 97.43 32.54 96.43 32.01C95.44 31.48 91.99 30.13 91.1 29.75Z M139.35 33.28C138.36 32.34 136.73 31.2 135.65 30.56C134.56 29.93 133.84 29.78 132.85 29.48C131.85 29.18 131.09 28.88 129.69 28.76C128.28 28.64 125.8 28.64 124.44 28.76C123.09 28.88 122.65 29.06 121.55 29.48C120.45 29.9 118.86 30.62 117.85 31.29C116.84 31.95 115.89 33.09 115.5 33.46L115.14 33.09L115.14 30.29L114.51 29.66L103.57 29.75L103.12 30.11L103.03 71.5L103.39 71.95L114.6 72.04L115.14 71.59C115.15 67.63 115.17 52.05 115.23 47.82C115.29 43.59 115.32 46.84 115.5 46.2C115.68 45.55 115.92 44.66 116.31 43.94C116.7 43.21 117.22 42.43 117.85 41.86C118.48 41.29 119.38 40.82 120.11 40.5C120.83 40.19 121.21 40.02 122.19 39.96C123.16 39.9 124.96 39.95 125.98 40.14C127 40.34 127.7 40.73 128.33 41.14C128.96 41.54 129.35 42.01 129.78 42.58C130.2 43.15 130.6 43.88 130.86 44.57C131.12 45.26 131.24 42.45 131.31 46.74C131.39 51.03 131.25 66.13 131.31 70.32C131.37 74.51 131.61 71.6 131.67 71.86C131.94 71.9 131.36 72.11 133.3 72.13C135.24 72.14 141.66 71.98 143.33 71.95L143.69 71.04C143.69 67.35 143.74 53.7 143.69 48.91C143.65 44.12 143.54 43.82 143.42 42.31C143.3 40.81 143.27 40.9 142.97 39.87C142.67 38.85 142.21 37.27 141.61 36.17C141.01 35.07 140.35 34.21 139.35 33.28Z M315.46 29.66L304.34 29.75C304.3 29.83 304.13 29.63 304.07 30.2C304.01 30.78 304 32.69 303.98 33.19L303.71 33.37C303.32 33.02 302.34 31.94 301.36 31.29C300.38 30.64 299.15 29.92 297.84 29.48C296.53 29.04 295.07 28.77 293.5 28.67C291.94 28.56 289.77 28.71 288.44 28.85C287.12 28.98 286.71 29.07 285.55 29.48C284.39 29.89 282.51 30.76 281.48 31.29C280.46 31.81 280.35 31.8 279.41 32.64C278.46 33.49 276.8 35.04 275.79 36.35C274.78 37.66 274.01 39.06 273.35 40.5C272.69 41.95 272.13 43.67 271.82 45.02C271.5 46.38 271.5 47.33 271.45 48.64C271.41 49.95 271.41 51.6 271.54 52.88C271.68 54.16 271.97 55.25 272.27 56.32C272.57 57.39 273.01 58.45 273.35 59.3C273.7 60.14 273.7 60.43 274.35 61.38C274.99 62.32 276.14 63.91 277.24 64.99C278.34 66.07 279.62 67.08 280.94 67.88C282.27 68.68 283.95 69.36 285.19 69.78C286.42 70.2 286.66 70.31 288.35 70.41C290.04 70.52 293.74 70.52 295.31 70.41C296.87 70.31 296.74 70.2 297.75 69.78C298.76 69.36 300.43 68.48 301.36 67.88C302.3 67.28 303.02 66.45 303.35 66.17L303.8 66.53C303.79 67.13 303.98 68.95 303.71 70.14C303.44 71.33 302.93 72.63 302.18 73.66C301.42 74.7 300.19 75.76 299.19 76.38C298.2 76.99 297.51 77.17 296.21 77.37C294.92 77.57 292.72 77.6 291.42 77.55C290.13 77.5 289.39 77.35 288.44 77.1C287.49 76.84 286.51 76.41 285.73 76.01C284.95 75.62 284.36 75.25 283.74 74.75C283.13 74.25 282.43 73.35 282.03 73.03C281.62 72.72 281.42 72.88 281.3 72.85L274.07 80.53L274.35 81.62C274.77 81.98 275.73 82.99 276.88 83.78C278.02 84.58 279.75 85.73 281.21 86.4C282.67 87.08 283.97 87.49 285.64 87.85C287.31 88.21 289.62 88.45 291.24 88.57C292.87 88.69 293.82 88.71 295.4 88.57C296.98 88.44 299.21 88.12 300.73 87.76C302.25 87.4 303.27 87.02 304.52 86.4C305.77 85.79 307.36 84.66 308.23 84.06C309.1 83.45 309.18 83.38 309.77 82.79C310.35 82.2 311 81.63 311.75 80.53C312.51 79.43 313.61 77.85 314.28 76.19C314.96 74.54 315.53 78.21 315.82 70.59C316.11 62.97 315.97 37.16 316 30.47L315.46 29.66Z M291.15 40.05C292.34 39.8 293.98 39.63 295.31 39.78C296.63 39.93 298.06 40.44 299.1 40.96C300.14 41.47 300.91 42.22 301.54 42.85C302.18 43.49 302.51 43.92 302.9 44.75C303.29 45.58 303.71 46.8 303.89 47.82C304.07 48.85 304.03 50.05 303.98 50.89C303.94 51.74 303.79 52.3 303.62 52.88C303.46 53.47 303.3 53.82 302.99 54.42C302.67 55.02 302.3 55.85 301.72 56.5C301.15 57.14 300.19 57.87 299.56 58.3C298.92 58.74 298.68 58.88 297.93 59.12C297.18 59.36 295.82 59.64 295.04 59.75C294.25 59.86 294.07 59.87 293.23 59.75C292.39 59.63 290.82 59.28 289.98 59.03C289.13 58.77 288.73 58.56 288.17 58.21C287.61 57.87 287.07 57.37 286.63 56.95C286.2 56.53 285.93 56.27 285.55 55.68C285.17 55.1 284.66 54.25 284.38 53.42C284.09 52.6 283.92 51.44 283.83 50.71C283.74 49.99 283.76 49.8 283.83 49.09C283.91 48.38 284.07 47.22 284.28 46.47C284.5 45.71 284.45 45.43 285.1 44.57C285.75 43.71 287.16 42.07 288.17 41.32C289.18 40.56 289.96 40.31 291.15 40.05Z M262.69 33C261.77 32.1 260.91 31.5 259.71 30.84C258.5 30.17 256.53 29.38 255.46 29.03C254.39 28.68 254.57 28.8 253.29 28.76C252.01 28.71 249.14 28.64 247.78 28.76C246.43 28.88 246.11 29.13 245.16 29.48C244.21 29.83 243.11 30.16 242.09 30.84C241.06 31.51 239.53 33.09 239.02 33.55L238.75 33.19L238.75 30.11L238.29 29.66L227.36 29.66L226.64 30.47L226.64 71.41L226.91 71.95L237.48 72.13L238.84 71.68C238.85 68.14 238.87 54.7 238.93 50.44C238.99 46.18 239.02 47.19 239.2 46.11C239.38 45.02 239.62 44.63 240.01 43.94C240.4 43.24 241.02 42.46 241.55 41.95C242.07 41.44 242.54 41.18 243.17 40.87C243.81 40.55 244.35 40.19 245.34 40.05C246.34 39.92 248.23 39.98 249.14 40.05C250.04 40.13 250.1 40.17 250.76 40.5C251.43 40.84 252.49 41.41 253.11 42.04C253.73 42.67 254.15 43.47 254.47 44.3C254.78 45.13 254.92 42.57 255.01 47.01C255.1 51.45 254.96 66.81 255.01 70.95C255.05 75.1 255.24 71.71 255.28 71.86C255.43 71.9 254.29 72.1 256.18 72.13C258.08 72.16 264.92 72.05 266.67 72.04L267.21 71.59C267.22 66.87 267.4 48.64 267.3 43.3C267.19 37.97 266.92 40.77 266.58 39.6C266.23 38.43 265.87 37.36 265.22 36.26C264.57 35.16 263.61 33.91 262.69 33Z M182.54 34.63C181.85 35.41 180.78 36.56 180.01 37.79C179.25 39.03 178.42 40.88 177.94 42.04C177.45 43.2 177.24 44.19 177.12 44.75C177 45.31 177.3 44.8 177.21 45.38C177.12 45.97 176.7 47.18 176.58 48.27C176.46 49.37 176.38 50.5 176.49 51.98C176.6 53.45 176.81 55.47 177.21 57.13C177.62 58.79 178.39 60.67 178.93 61.92C179.47 63.17 179.52 63.44 180.47 64.63C181.41 65.82 183.19 67.91 184.62 69.06C186.05 70.2 187.63 70.89 189.05 71.5C190.47 72.1 192.03 72.43 193.12 72.67C194.2 72.91 194.25 72.94 195.56 72.94C196.87 72.94 199.62 72.85 200.98 72.67C202.33 72.49 202.75 72.23 203.69 71.86C204.62 71.48 205.74 71 206.58 70.41C207.42 69.82 208.39 68.68 208.75 68.33L209.2 68.7L209.2 71.41L209.65 72.04C211.32 72.05 217.77 72.17 219.68 72.13C221.59 72.08 220.89 71.83 221.13 71.77L221.04 29.75L210.01 29.66L209.11 30.47L209.11 32.82L208.75 33.28C208.16 32.82 206.61 31.32 205.22 30.56C203.84 29.81 202.3 29.06 200.43 28.76C198.57 28.46 195.8 28.59 194.02 28.76C192.24 28.92 190.48 29.59 189.77 29.75C189.71 29.83 189.82 30.01 189.41 30.2C189 30.4 188.21 30.44 187.33 30.93C186.46 31.41 184.97 32.48 184.17 33.09C183.37 33.71 183.24 33.85 182.54 34.63Z M198.36 39.87C199.12 39.78 199.44 39.78 200.16 39.87C200.89 39.96 201.79 40.07 202.69 40.41C203.6 40.76 204.85 41.44 205.58 41.95C206.32 42.46 206.7 42.96 207.12 43.49C207.54 44.01 207.77 44.21 208.11 45.11C208.46 46.02 209.02 47.57 209.2 48.91C209.38 50.25 209.44 51.8 209.2 53.15C208.96 54.51 208.3 56.03 207.75 57.04C207.21 58.05 206.55 58.62 205.95 59.21C205.34 59.79 205.03 60.16 204.14 60.56C203.25 60.97 201.79 61.48 200.62 61.65C199.44 61.81 197.92 61.63 197.09 61.56C196.26 61.48 196.32 61.5 195.65 61.2C194.97 60.89 193.76 60.28 193.03 59.75C192.29 59.22 191.65 58.53 191.22 58.03C190.78 57.54 190.72 57.39 190.4 56.77C190.09 56.15 189.58 55.13 189.32 54.33C189.06 53.53 188.9 53.05 188.87 51.98C188.84 50.91 189.02 48.85 189.14 47.91C189.26 46.98 189.23 47.1 189.59 46.38C189.95 45.65 190.8 44.3 191.31 43.58C191.82 42.85 191.96 42.57 192.66 42.04C193.37 41.51 194.61 40.77 195.56 40.41C196.5 40.05 197.59 39.96 198.36 39.87Z M67.25 25.05C66.24 24.22 64.89 23.32 63.54 22.61C62.2 21.91 60.65 21.23 59.21 20.81C57.76 20.38 56.03 20.22 54.87 20.08C53.71 19.95 54.45 19.53 52.25 19.99C50.05 20.46 44.36 22.21 41.68 22.88C39 23.56 37.13 23.82 36.17 24.06C35.2 24.3 35.94 24.28 35.9 24.33C35.72 24.35 35.73 24.18 34.81 24.42C33.89 24.66 32.46 25.25 30.38 25.78C28.31 26.3 24 27.15 22.34 27.58C20.69 28.02 20.76 28.26 20.44 28.4C20.43 33.98 20.41 56.09 20.35 61.92C20.29 67.75 20.13 61.9 20.08 63.36C20.04 64.82 20.02 69.22 20.08 70.68C20.14 72.14 20.38 71.89 20.44 72.13C22.39 72.16 29.34 72.16 32.1 72.31C34.86 72.46 35.1 72.57 36.98 73.03C38.86 73.5 41.86 74.51 43.4 75.11C44.93 75.71 45.44 76.16 46.2 76.65C46.95 77.13 47.43 77.72 47.91 78C48.4 78.29 48.89 78.3 49.09 78.36C49.42 78.09 49.78 77.47 51.08 76.74C52.37 76 54.89 74.64 56.86 73.94C58.83 73.23 61.12 72.78 62.91 72.49C64.7 72.2 66.51 72.34 67.61 72.22C68.71 72.1 68.63 72.07 69.51 71.77C70.38 71.47 71.98 70.86 72.85 70.41C73.72 69.96 74.03 69.75 74.75 69.06C75.47 68.36 76.53 67.32 77.19 66.26C77.85 65.19 78.47 63.24 78.72 62.64L78.45 61.83L79 61.38C79.01 60.55 79.15 57.54 79.09 56.41C79.03 55.28 78.89 55.31 78.63 54.6C78.38 53.89 78.05 52.99 77.55 52.16C77.05 51.33 76.38 50.4 75.65 49.63C74.93 48.86 74.45 48.26 73.21 47.55C71.98 46.84 69.07 45.74 68.24 45.38C68.6 44.95 69.88 43.53 70.41 42.76C70.94 41.99 71.12 41.47 71.41 40.77C71.69 40.08 71.99 39.63 72.13 38.61C72.26 37.58 72.4 36.05 72.22 34.63C72.04 33.22 71.48 31.29 71.04 30.11C70.61 28.94 70.23 28.43 69.6 27.58C68.97 26.74 68.26 25.88 67.25 25.05Z M70.86 59.66L70.68 60.2C70.02 60.26 67.79 60.38 66.71 60.56C65.62 60.74 64.95 61 64.18 61.29C63.41 61.57 63.08 61.92 62.1 62.28C61.12 62.64 59.43 63.02 58.3 63.45C57.17 63.89 56.53 64.13 55.32 64.9C54.12 65.67 52.14 67.16 51.08 68.06C50.01 68.97 49.27 69.94 48.91 70.32L48.55 70.32C47.94 69.72 46.33 67.81 44.93 66.71C43.53 65.61 42.09 64.7 40.14 63.73C38.2 62.75 34.84 61.44 33.28 60.83C31.71 60.23 31.66 60.28 30.75 60.11C29.83 59.95 28.26 59.89 27.76 59.84L28.22 59.21L32.19 58.21L32.46 57.85C32.99 57.76 34.6 57.39 35.62 57.31C36.65 57.23 37.34 57.13 38.61 57.4C39.87 57.67 41.96 58.39 43.21 58.94C44.46 59.48 45.28 60.05 46.11 60.65C46.93 61.26 47.84 62.23 48.18 62.55L48.82 62.64C49.48 62.13 51.78 60.25 52.79 59.57C53.8 58.89 54.28 58.8 54.87 58.58C55.46 58.35 55.98 58.35 56.32 58.21C56.65 58.08 56.33 57.94 56.86 57.76C57.39 57.58 58.48 57.25 59.48 57.13C60.47 57.01 61.92 56.99 62.82 57.04C63.73 57.08 63.56 56.96 64.9 57.4C66.24 57.84 69.87 59.28 70.86 59.66Z M35.35 32.01L36.17 31.74C38.58 31.74 47.75 31.62 50.62 31.74C53.5 31.86 52.73 32.22 53.42 32.46C54.12 32.7 54.28 32.72 54.78 33.19C55.28 33.65 56.09 34.75 56.41 35.26C56.72 35.78 56.66 35.67 56.68 36.26C56.69 36.84 56.74 38.08 56.5 38.79C56.26 39.49 55.71 40.02 55.23 40.5C54.75 40.99 54.42 41.36 53.61 41.68C52.79 41.99 53.36 42.28 50.35 42.4C47.34 42.52 38 42.4 35.53 42.4C35.47 42.27 35.2 43.32 35.17 41.59C35.14 39.86 35.32 33.61 35.35 32.01Z M153.18 18.73L152.64 19.36L152.55 29.48L146.49 29.75C146.45 29.87 146.25 28.79 146.22 30.47C146.19 32.16 146.3 38.31 146.31 39.87L146.76 40.23L152.27 40.14L152.55 40.59C152.55 44.03 152.41 57.16 152.55 61.2C152.68 65.23 152.95 63.7 153.36 64.81C153.77 65.92 154.43 67.05 154.99 67.88C155.54 68.71 156.19 69.3 156.7 69.78C157.21 70.26 157.3 70.37 158.06 70.77C158.81 71.18 160.17 71.89 161.22 72.22C162.27 72.55 163.28 72.66 164.38 72.76C165.48 72.87 166.75 72.88 167.82 72.85C168.89 72.82 169.74 72.76 170.8 72.58C171.85 72.4 173.48 71.96 174.14 71.77C174.8 71.57 174.62 71.56 174.77 71.41C174.92 71.26 175.03 72.47 175.04 70.86C175.06 69.25 174.89 63.26 174.86 61.74L173.87 61.2C173.58 61.27 173.21 61.59 172.15 61.65C171.1 61.71 168.52 61.66 167.54 61.56C166.57 61.45 166.7 61.41 166.28 61.01C165.86 60.62 165.23 59.51 165.01 59.21L164.83 40.41L165.2 40.14L174.32 40.14C174.41 40.01 174.77 40.99 174.86 39.33C174.95 37.67 174.86 31.72 174.86 30.2L174.14 29.66L165.11 29.66L164.83 29.39C164.83 27.73 164.88 21.2 164.83 19.45C164.79 17.7 164.61 19 164.56 18.91L153.18 18.73Z M64.54 13.04C64.37 12.84 64.9 12.84 63.82 12.49C62.73 12.15 59.09 11.27 58.03 10.96C56.98 10.64 57.93 10.7 57.49 10.6C57.05 10.49 56.11 10.51 55.41 10.32C54.72 10.14 55.68 10.17 53.33 9.51C50.99 8.85 44.46 7.24 41.32 6.35C38.17 5.46 36.09 4.54 34.45 4.18C32.81 3.82 31.97 4.18 31.47 4.18C27.25 6.83 10.75 17.15 6.17 20.08C1.59 23.02 4.36 21.51 4 21.8L4 22.79C4.12 22.91 3.95 23.26 4.72 23.52C5.49 23.77 7.96 24.19 8.61 24.33L9.15 25.05C9.15 25.87 9.38 28.7 9.15 29.93C8.92 31.17 8.02 32.04 7.79 32.46C7.87 32.82 8.4 33.56 8.25 34.63C8.1 35.7 7.16 37.87 6.89 38.88C6.62 39.89 6.64 40.25 6.62 40.68C6.61 41.12 6.7 41.26 6.8 41.5C6.91 41.74 7.03 41.95 7.25 42.13C7.48 42.31 7.57 42.45 8.16 42.58C8.74 42.72 9.95 42.99 10.78 42.94C11.6 42.9 12.73 42.42 13.13 42.31L13.94 41.32C13.89 40.79 13.79 38.85 13.67 38.15C13.55 37.46 13.29 37.46 13.22 37.16C13.14 36.86 13.34 36.71 13.22 36.35C13.1 35.99 12.61 35.22 12.49 34.99C12.57 34.6 12.95 33.26 12.95 32.64C12.95 32.03 12.69 31.66 12.49 31.29C12.3 30.91 11.89 30.53 11.77 30.38L11.95 25.23C13.14 25.44 17.7 26.3 19.09 26.5C20.47 26.69 18.32 26.86 20.26 26.41C22.21 25.96 28.68 24.35 30.75 23.79C32.81 23.23 32.16 23.19 32.64 23.07C33.12 22.94 33.2 23.17 33.64 23.07C34.07 22.96 34.6 22.6 35.26 22.43C35.93 22.27 36.69 22.31 37.61 22.07C38.53 21.83 39.1 21.42 40.77 20.99C42.45 20.55 46.42 19.78 47.64 19.45C48.86 19.12 48.02 19.07 48.09 19C48.41 18.95 47.36 19.41 49.99 18.73C52.63 18.05 61.59 15.57 63.91 14.93L64.63 14.39L64.81 13.67C64.76 13.56 64.7 13.23 64.54 13.04Z';
const WORDMARK_STAR_PATH =
  'M90.86 5.67Q91.25 4.76 91.65 5.67L94.70 12.77Q94.90 13.23 95.40 13.28L103.10 13.99Q104.09 14.08 103.34 14.74L97.53 19.85Q97.16 20.18 97.27 20.66L98.97 28.20Q99.19 29.18 98.33 28.67L91.68 24.72Q91.25 24.47 90.82 24.72L84.18 28.67Q83.32 29.18 83.54 28.20L85.23 20.66Q85.34 20.18 84.97 19.85L79.16 14.74Q78.41 14.08 79.41 13.99L87.10 13.28Q87.60 13.23 87.80 12.77Z';

// Standalone B-monogram + graduation cap + open-book + star emblem (viewBox 0 0 64 64)
const EMBLEM_BLUE_PATH =
  'M42.36 22.35C41.76 21.85 40.95 21.31 40.14 20.89C39.34 20.46 38.14 19.99 37.55 19.8C36.95 19.61 37.01 19.82 36.57 19.75C36.14 19.68 35.48 19.44 34.95 19.37C34.42 19.3 34.7 19.04 33.38 19.32C32.07 19.6 28.66 20.64 27.05 21.05C25.45 21.45 24.33 21.61 23.75 21.75C23.18 21.89 23.62 21.89 23.59 21.91C23.48 21.92 23.49 21.82 22.94 21.97C22.39 22.11 21.54 22.46 20.29 22.78C19.05 23.09 16.47 23.6 15.48 23.86C14.49 24.12 14.53 24.27 14.34 24.35L14.24 24.56C14.24 27.87 14.31 40.96 14.29 44.41C14.27 47.87 14.15 44.4 14.13 45.28C14.1 46.15 14.09 48.78 14.13 49.66C14.16 50.53 14.31 50.38 14.34 50.52C15.51 50.54 19.67 50.54 21.32 50.63C22.97 50.72 23.5 50.93 24.24 51.07C24.98 51.2 25.12 51.24 25.76 51.44C26.4 51.65 27.41 52.01 28.08 52.31C28.75 52.61 29.31 52.94 29.76 53.23C30.21 53.52 30.5 53.87 30.79 54.04C31.07 54.21 31.37 54.22 31.49 54.26C31.69 54.09 31.9 53.72 32.68 53.28C33.45 52.84 35.28 51.95 36.14 51.61C37 51.26 37.51 51.32 37.82 51.23C38.12 51.14 37.95 51.09 37.98 51.07C38.46 50.98 40.08 50.66 40.85 50.58C41.61 50.5 42.1 50.62 42.58 50.58C43.05 50.53 43.19 50.49 43.71 50.31C44.24 50.13 45.19 49.77 45.71 49.5C46.24 49.23 46.42 49.1 46.85 48.69C47.28 48.27 47.91 47.65 48.31 47.01C48.71 46.37 49.08 45.21 49.23 44.85L49.07 44.36L49.39 44.09C49.4 43.59 49.48 41.79 49.45 41.11C49.41 40.44 49.33 40.46 49.18 40.03C49.02 39.61 48.82 39.07 48.53 38.57C48.23 38.08 47.82 37.52 47.39 37.06C46.96 36.6 46.46 36.16 45.93 35.81C45.4 35.46 44.7 35.16 44.2 34.95C43.7 34.73 43.16 34.59 42.96 34.52L42.96 34.35C43.05 34.27 43.33 34.1 43.55 33.87C43.77 33.63 44.04 33.3 44.25 32.95C44.47 32.59 44.71 32.12 44.85 31.76C44.98 31.4 44.99 31 45.06 30.78C45.14 30.57 45.24 30.91 45.28 30.46C45.33 30.01 45.37 28.72 45.34 28.08C45.3 27.44 45.18 27.07 45.06 26.62C44.95 26.17 44.85 25.83 44.63 25.37C44.42 24.91 44.15 24.36 43.77 23.86C43.39 23.36 42.96 22.84 42.36 22.35Z M44.52 43.06L44.42 43.39C44.02 43.42 42.69 43.49 42.04 43.6C41.39 43.71 40.98 43.86 40.52 44.03C40.06 44.21 39.86 44.41 39.28 44.63C38.69 44.85 37.68 45.07 37.01 45.33C36.33 45.59 35.94 45.74 35.22 46.2C34.5 46.66 33.32 47.55 32.68 48.09C32.04 48.63 31.6 49.22 31.38 49.44L31.16 49.44C30.8 49.08 29.68 47.86 29 47.28C28.33 46.7 28.27 46.57 27.11 45.98C25.95 45.4 23.06 44.17 22.02 43.76C20.99 43.36 21.14 43.62 20.89 43.55C20.64 43.48 20.87 43.39 20.51 43.33C20.15 43.27 19.02 43.2 18.72 43.17L19 42.79C19.2 42.75 19.91 42.62 20.24 42.52C20.56 42.42 20.75 42.25 20.94 42.2C21.13 42.14 21.3 42.2 21.38 42.2L21.54 41.98C21.85 41.92 23.07 41.69 23.43 41.65C23.79 41.62 23.4 41.75 23.7 41.76C24 41.77 24.6 41.61 25.22 41.71C25.83 41.81 26.97 42.2 27.38 42.36C27.78 42.51 27.6 42.58 27.65 42.63C27.7 42.63 27.63 42.46 27.97 42.63C28.32 42.8 29.21 43.3 29.7 43.66C30.2 44.02 30.74 44.6 30.95 44.79L31.33 44.85C31.72 44.54 33.1 43.41 33.71 43.01C34.31 42.6 34.6 42.55 34.95 42.41C35.3 42.28 35.62 42.28 35.82 42.2C36.01 42.11 35.83 42.03 36.14 41.92C36.46 41.82 37.11 41.62 37.71 41.55C38.3 41.47 39.17 41.47 39.71 41.49C40.25 41.52 40.7 41.64 40.95 41.71C41.21 41.78 41.08 41.88 41.22 41.92C41.37 41.97 41.72 41.97 41.82 41.98L41.93 42.14C42.06 42.17 42.31 42.15 42.74 42.3C43.17 42.46 44.23 42.93 44.52 43.06Z M23.27 26.51C23.35 26.48 22.23 26.38 23.75 26.35C25.28 26.32 30.69 26.28 32.41 26.35C34.13 26.42 33.67 26.64 34.09 26.78C34.5 26.92 34.6 26.93 34.9 27.21C35.19 27.49 35.68 28.15 35.87 28.46C36.06 28.76 36.02 28.7 36.03 29.05C36.04 29.4 36.07 30.14 35.92 30.57C35.78 30.99 35.46 31.31 35.17 31.59C34.88 31.88 34.68 32.11 34.19 32.3C33.71 32.49 34.05 32.66 32.25 32.73C30.44 32.8 24.85 32.73 23.38 32.73C23.34 32.65 23.18 33.28 23.16 32.24C23.14 31.21 23.25 27.47 23.27 26.51Z M40.74 15.15C40.64 15.03 40.95 15.03 40.31 14.83C39.66 14.62 37.47 14.1 36.84 13.91C36.21 13.72 36.78 13.75 36.52 13.69C36.26 13.63 35.69 13.64 35.28 13.53C34.86 13.42 35.44 13.44 34.03 13.04C32.63 12.65 28.72 11.68 26.84 11.15C24.95 10.62 23.53 10.09 22.73 9.85C21.92 9.62 22.32 9.74 22.02 9.74C21.73 9.74 21.12 9.83 20.94 9.85C18.42 11.44 8.54 17.61 5.8 19.37C3.06 21.13 4.72 20.23 4.5 20.4L4.5 20.99C4.57 21.07 4.47 21.27 4.93 21.43C5.39 21.58 6.87 21.83 7.26 21.91L7.58 22.35C7.58 22.83 7.72 24.53 7.58 25.27C7.45 26.01 6.91 26.53 6.77 26.78C6.82 27 7.09 27.64 7.04 28.08C7 28.52 6.59 29.12 6.5 29.43C6.41 29.74 6.55 29.72 6.5 29.92C6.46 30.12 6.3 30.32 6.23 30.62C6.16 30.92 6.08 31.44 6.07 31.7C6.06 31.96 6.11 32.05 6.18 32.19C6.24 32.33 6.31 32.46 6.45 32.57C6.58 32.68 6.64 32.76 6.99 32.84C7.34 32.92 8.06 33.08 8.56 33.05C9.05 33.03 9.73 32.74 9.96 32.68L10.45 32.08C10.42 31.77 10.36 30.6 10.29 30.19C10.22 29.77 10.06 29.77 10.02 29.59C9.97 29.41 10.09 29.32 10.02 29.11C9.94 28.89 9.66 28.52 9.58 28.3C9.51 28.07 9.58 27.84 9.58 27.75L9.8 27.54C9.81 27.43 9.89 27.13 9.85 26.89C9.82 26.65 9.7 26.3 9.58 26.08C9.47 25.85 9.22 25.63 9.15 25.54C9.15 25.05 9.13 23.13 9.15 22.62C9.17 22.1 9.24 22.48 9.26 22.45C9.97 22.58 12.7 23.09 13.53 23.21C14.36 23.33 13.07 23.43 14.24 23.16C15.4 22.89 19.27 21.92 20.51 21.59C21.74 21.25 21.36 21.23 21.65 21.16C21.93 21.08 21.98 21.22 22.24 21.16C22.5 21.09 22.82 20.88 23.21 20.78C23.61 20.68 24.07 20.7 24.62 20.56C25.17 20.42 25.95 20.06 26.51 19.91C27.08 19.76 27.46 19.79 28.03 19.64C28.6 19.5 29.49 19.15 29.92 19.05C30.35 18.94 30.51 19 30.62 18.99L30.89 18.72C31.08 18.69 30.92 18.83 32.03 18.56C33.14 18.29 36.56 17.38 37.55 17.1C38.53 16.82 37.63 16.96 37.93 16.88C38.22 16.8 38.93 16.71 39.33 16.61C39.74 16.51 40.12 16.4 40.36 16.29C40.6 16.18 40.72 16.02 40.79 15.96L40.9 15.53C40.87 15.47 40.84 15.27 40.74 15.15Z';
const EMBLEM_STAR_PATH =
  'M51.72 7.34Q52.00 6.70 52.28 7.34L53.97 11.28Q54.11 11.60 54.46 11.63L58.72 12.03Q59.42 12.09 58.89 12.55L55.68 15.38Q55.41 15.61 55.49 15.95L56.43 20.13Q56.58 20.81 55.98 20.45L52.30 18.27Q52.00 18.09 51.70 18.27L48.02 20.45Q47.42 20.81 47.57 20.13L48.51 15.95Q48.59 15.61 48.32 15.38L45.11 12.55Q44.58 12.09 45.28 12.03L49.54 11.63Q49.89 11.60 50.03 11.28Z';

const COLORS = {
  navy: '#14285F',
  blue: '#0E62DF',
  gold: '#FBB534',
  ink: '#0F172A',
  slate: '#334155',
  muted: '#64748B',
  border: '#CBD5E1',
  line: '#E2E8F0',
  stripBg: '#FAFBFD',
  emerald: '#047857',
  amber: '#B45309',
  sigInk: '#132958',
};

const CATEGORY_LABELS = {
  TWK: 'Wawasan Kebangsaan',
  TIU: 'Intelegensi Umum',
  TKP: 'Karakteristik Pribadi',
  MANAJERIAL: 'Kompetensi Manajerial',
  SOSIOKULTURAL: 'Sosio Kultural',
  WAWANCARA: 'Wawancara',
  TEKNIS: 'Kompetensi Teknis',
  SKB: 'Seleksi Bidang',
};

const EXAM_TYPE_LABELS = {
  CPNS_SKD: 'CPNS SKD',
  PPPK: 'PPPK',
  CPNS_SKB: 'CPNS SKB',
};

/**
 * Draw a symmetrical 5-pointed star centered at (cx, cy).
 */
function drawStar(doc, cx, cy, outerR, fillColor, innerRatio = 0.45) {
  const pts = [];
  for (let k = 0; k < 10; k += 1) {
    const angle = ((-90 + k * 36) * Math.PI) / 180;
    const rad = k % 2 === 0 ? outerR : outerR * innerRatio;
    pts.push([cx + rad * Math.cos(angle), cy + rad * Math.sin(angle)]);
  }
  doc.save().moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    doc.lineTo(pts[i][0], pts[i][1]);
  }
  doc.closePath().fill(fillColor).restore();
}

/**
 * Render the Bintang TRYOUT CASN vector lockup at (x, y) with given height.
 */
function drawBrandLogo(doc, x, y, targetHeight = 44) {
  const scale = targetHeight / 104;
  doc.save();
  doc.translate(x, y);
  doc.scale(scale);
  doc.path(WORDMARK_BLUE_PATH).fill(COLORS.blue, 'even-odd');
  doc.path(WORDMARK_STAR_PATH).fill(COLORS.gold);
  doc.fillColor('#425463').font('Helvetica-Bold').fontSize(17.5)
    .text('TRYOUT CASN', 79, 80.5, { characterSpacing: 3.4, lineBreak: false });
  doc.restore();
}

/**
 * Render a soft centered silhouette watermark of the Bintang emblem.
 */
function drawLogoSilhouette(doc, cx, cy, size = 230) {
  const scale = size / 64;
  doc.save();
  doc.opacity(0.055);
  doc.translate(cx - size / 2, cy - size / 2);
  doc.scale(scale);
  doc.path(EMBLEM_BLUE_PATH).fill(COLORS.blue, 'even-odd');
  doc.path(EMBLEM_STAR_PATH).fill(COLORS.blue);
  doc.restore();
}

/**
 * Draw text curved along a circular arc inside the wet-ink stamp.
 */
function drawCircularStampText(doc, cx, cy, radius, text, startAngleDeg, clockwise = true) {
  const chars = text.split('');
  if (chars.length === 0) return;
  doc.font('Helvetica-Bold').fontSize(6.2);
  const widths = chars.map((ch) => Math.max(3.6, doc.widthOfString(ch) * 1.28));
  const totalArc = widths.reduce((sum, w) => sum + w, 0) / radius;
  let angle = (startAngleDeg * Math.PI) / 180 + (clockwise ? -totalArc / 2 : totalArc / 2);

  chars.forEach((ch, idx) => {
    const w = widths[idx];
    const half = (w / 2) / radius;
    const midAngle = angle + (clockwise ? half : -half);
    const px = cx + radius * Math.cos(midAngle);
    const py = cy + radius * Math.sin(midAngle);
    const rotDeg = (midAngle * 180) / Math.PI + (clockwise ? 90 : -90);

    doc.save();
    doc.translate(px, py);
    doc.rotate(rotDeg);
    doc.fillColor(COLORS.blue).text(ch, -w / 2, -3, { width: w, align: 'center', lineBreak: false });
    doc.restore();

    angle += clockwise ? w / radius : -(w / radius);
  });
}

/**
 * Draw an authentic translucent wet-ink stamp ('Cap Basah') using the Bintang emblem.
 */
function drawWetInkStamp(doc, cx, cy, radius = 37, tiltDeg = -8) {
  doc.save();
  doc.translate(cx, cy);
  doc.rotate(tiltDeg);
  doc.opacity(0.68);

  // Double outer rings & inner core ring
  doc.circle(0, 0, radius).lineWidth(1.6).strokeColor(COLORS.blue).stroke();
  doc.circle(0, 0, radius - 3.5).lineWidth(0.75).strokeColor(COLORS.blue).stroke();
  doc.circle(0, 0, radius - 14).lineWidth(0.75).strokeColor(COLORS.blue).stroke();

  // Curved stamp text & divider stars
  drawCircularStampText(doc, 0, 0, radius - 9, 'BINTANG CASN', -90, true);
  drawCircularStampText(doc, 0, 0, radius - 9, 'TERVERIFIKASI', 90, false);
  drawStar(doc, -(radius - 9), 0, 2.5, COLORS.blue);
  drawStar(doc, radius - 9, 0, 2.5, COLORS.blue);

  // Center B-emblem logo inside core ring
  const iconSize = (radius - 14) * 1.52;
  const iconScale = iconSize / 64;
  doc.save();
  doc.translate(-iconSize / 2, -iconSize / 2);
  doc.scale(iconScale);
  doc.path(EMBLEM_BLUE_PATH).fill(COLORS.blue, 'even-odd');
  doc.path(EMBLEM_STAR_PATH).fill(COLORS.blue);
  doc.restore();

  doc.restore();
}

/**
 * Draw a calligraphic signature with an integrated 5-point star flourish.
 */
function drawStarSignature(doc, x, y) {
  doc.save();
  doc.translate(x, y);
  doc.strokeColor(COLORS.sigInk).lineCap('round').lineJoin('round');

  // Expressive initial 'B' loop + cursive cadence rising into the star
  doc.lineWidth(1.45)
    .moveTo(9, 31)
    .bezierCurveTo(3, 18, 12, 2, 20, 4)
    .bezierCurveTo(26, 6, 12, 24, 6, 34)
    .bezierCurveTo(13, 17, 31, 8, 33, 15)
    .bezierCurveTo(34, 20, 20, 23, 19, 24)
    .bezierCurveTo(36, 22, 40, 31, 26, 34)
    .bezierCurveTo(38, 33, 44, 21, 49, 22)
    .bezierCurveTo(52, 23, 47, 32, 53, 31)
    .bezierCurveTo(58, 30, 61, 21, 65, 22.5)
    .bezierCurveTo(68, 24, 63, 32, 71, 30)
    .bezierCurveTo(80, 28, 88, 23, 93, 18)
    .stroke();

  // Continuous single-stroke 5-pointed star + confident underline exit flourish
  const scx = 103;
  const scy = 15;
  const sr = 11;
  const v = [];
  for (let k = 0; k < 5; k += 1) {
    const ang = ((-90 + k * 72) * Math.PI) / 180;
    v.push([scx + sr * Math.cos(ang), scy + sr * Math.sin(ang)]);
  }
  doc.lineWidth(1.25)
    .moveTo(93, 18)
    .bezierCurveTo(94, 17, 95.5, 21, v[3][0], v[3][1])
    .bezierCurveTo(99, 15, 101.5, 9, v[0][0], v[0][1])
    .bezierCurveTo(105, 10, 107.5, 17, v[2][0], v[2][1])
    .bezierCurveTo(103, 18, 97, 14, v[4][0], v[4][1])
    .bezierCurveTo(101, 11, 108, 11.5, v[1][0], v[1][1])
    .bezierCurveTo(121, 15, 128, 26, 108, 34)
    .bezierCurveTo(84, 41, 48, 39, 24, 41)
    .stroke();

  doc.restore();
}

/**
 * Generate a verified landscape A4 PDF certificate with an embedded QR verification code.
 */
async function generateCertificateBuffer({
  attempt,
  result,
  batch,
  user,
  categoryBreakdown = [],
  verificationCode,
  verificationUrl,
}) {
  const qrBuffer = await QRCode.toBuffer(verificationUrl, {
    width: 150,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 24,
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;   // 841.89 pt
    const H = doc.page.height;  // 595.28 pt

    // Archival paper base & classic double navy-gold border
    doc.rect(0, 0, W, H).fill('#FCFCFE');
    doc.rect(18, 18, W - 36, H - 36).fill('#FFFFFF').lineWidth(2.5).strokeColor(COLORS.navy).stroke();
    doc.rect(24, 24, W - 48, H - 48).lineWidth(1).strokeColor(COLORS.gold).stroke();
    doc.rect(29, 29, W - 58, H - 58).lineWidth(0.5).strokeColor(COLORS.border).stroke();

    // 4 geometric corner brackets + gold star accents
    [
      [24, 24, 1, 1],
      [W - 24, 24, -1, 1],
      [24, H - 24, 1, -1],
      [W - 24, H - 24, -1, -1],
    ].forEach(([cx, cy, sx, sy]) => {
      doc.save().lineWidth(2.5).strokeColor(COLORS.navy)
        .moveTo(cx, cy).lineTo(cx + sx * 32, cy)
        .moveTo(cx, cy).lineTo(cx, cy + sy * 32)
        .stroke().restore();
      drawStar(doc, cx + sx * 12, cy + sy * 12, 4.5, COLORS.gold);
    });

    // Top Header: Centered Bintang Logo + Flanking Serial & Track Info
    drawBrandLogo(doc, (W - 135) / 2, 42, 44);

    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7)
      .text('NO. SERTIFIKAT', 54, 54, { lineBreak: false });
    doc.fillColor(COLORS.navy).font('Courier-Bold').fontSize(9.5)
      .text(verificationCode || '-', 54, 65, { lineBreak: false });

    const examType = batch?.period?.exam_type || 'CPNS_SKD';
    const examLabel = EXAM_TYPE_LABELS[examType] || examType.replace(/_/g, ' ');
    const trackLabel = String(attempt?.registration?.formation_track || 'UMUM').replace(/_/g, ' ');
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7)
      .text('JALUR FORMASI', W - 230, 54, { width: 176, align: 'right', lineBreak: false });
    doc.fillColor(COLORS.blue).font('Helvetica-Bold').fontSize(9.5)
      .text(`${examLabel}  •  ${trackLabel}`, W - 250, 65, { width: 196, align: 'right', lineBreak: false });

    // Formal Serif Title & Gold Divider
    const mainTitle = result.passed_all ? 'SERTIFIKAT KELULUSAN EVALUASI' : 'SERTIFIKAT HASIL EVALUASI';
    doc.fillColor(COLORS.navy).font('Times-Bold').fontSize(21)
      .text(mainTitle, 54, 99, { width: W - 108, align: 'center', lineBreak: false });

    doc.save().lineWidth(1.5).strokeColor(COLORS.gold)
      .moveTo(W / 2 - 120, 129).lineTo(W / 2 - 13, 129)
      .moveTo(W / 2 + 13, 129).lineTo(W / 2 + 120, 129)
      .stroke().restore();
    drawStar(doc, W / 2, 129, 6, COLORS.gold);

    // Recipient Citation
    doc.fillColor(COLORS.slate).font('Times-Italic').fontSize(11.5)
      .text('Dengan ini menyatakan bahwa peserta simulasi di bawah ini:', 54, 142, {
        width: W - 108,
        align: 'center',
        lineBreak: false,
      });

    const participantName = String(user?.full_name || '-').toUpperCase();
    const nameFontSize = participantName.length > 36 ? 19 : participantName.length > 28 ? 22 : 25;
    doc.fillColor(COLORS.ink).font('Times-Bold').fontSize(nameFontSize)
      .text(participantName, 54, 163, { width: W - 108, align: 'center', lineBreak: false });

    const examDateStr = batch?.exam_date
      ? new Date(batch.exam_date).toLocaleDateString('id-ID', { dateStyle: 'long' })
      : '-';
    const periodText = batch?.period?.name ? `  •  ${batch.period.name}` : '';
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(10)
      .text(`Telah menyelesaikan ${batch?.name || '-'} (${examDateStr})${periodText}`, 54, 199, {
        width: W - 108,
        align: 'center',
        lineBreak: false,
      });

    // Horizontal Summary Score Strip (y = 228 .. 371)
    const stripX = 65;
    const stripW = W - 130;
    const stripY = 228;
    const stripH = 143;

    doc.rect(stripX, stripY, stripW, stripH).fill(COLORS.stripBg);
    doc.save().lineWidth(1.5).strokeColor(COLORS.navy)
      .moveTo(stripX, stripY).lineTo(stripX + stripW, stripY)
      .moveTo(stripX, stripY + stripH).lineTo(stripX + stripW, stripY + stripH)
      .stroke().restore();

    // Subtle Bintang Logo Silhouette Watermark across center of strip
    drawLogoSilhouette(doc, W / 2, 280, 230);

    // Left Total Score Column inside Strip
    const items = categoryBreakdown.length > 0
      ? categoryBreakdown
      : [
          { category_code: 'TWK', score: result.twk_score, passing_grade: batch?.period?.passing_grade_twk ?? 65, passed: result.passed_twk, max_score: 150 },
          { category_code: 'TIU', score: result.tiu_score, passing_grade: batch?.period?.passing_grade_tiu ?? 80, passed: result.passed_tiu, max_score: 175 },
          { category_code: 'TKP', score: result.tkp_score, passing_grade: batch?.period?.passing_grade_tkp ?? 166, passed: result.passed_tkp, max_score: 225 },
        ];
    const maxTotal = items.reduce((acc, it) => acc + (Number(it.max_score) || 0), 0) || 550;

    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8.5)
      .text(`TOTAL SKOR ${examLabel.toUpperCase()}`, stripX + 18, stripY + 16, { lineBreak: false });
    doc.fillColor(COLORS.navy).font('Times-Bold').fontSize(52)
      .text(String(result.total_score), stripX + 18, stripY + 34, { lineBreak: false });
    const scoreTextW = doc.widthOfString(String(result.total_score));
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(13)
      .text(`/ ${maxTotal}`, stripX + 26 + scoreTextW, stripY + 64, { lineBreak: false });

    drawStar(doc, stripX + 24, stripY + 115, 5.5, COLORS.gold);
    doc.fillColor(result.passed_all ? COLORS.emerald : COLORS.amber).font('Helvetica-Bold').fontSize(9)
      .text(result.passed_all ? 'MEMENUHI AMBANG BATAS' : 'BELUM MEMENUHI PG', stripX + 34, stripY + 111, { lineBreak: false });

    // Vertical divider
    const divX = stripX + 200;
    doc.save().lineWidth(1).strokeColor(COLORS.border)
      .moveTo(divX, stripY + 14).lineTo(divX, stripY + stripH - 12)
      .stroke().restore();

    // Right Subtest Columns (supports 1 to 4 categories dynamically)
    const displayItems = items.slice(0, 4);
    const colsAreaX = divX + 22;
    const colsAreaW = stripX + stripW - colsAreaX - 12;
    const colW = colsAreaW / Math.max(1, displayItems.length);

    displayItems.forEach((it, idx) => {
      const cx0 = colsAreaX + idx * colW;
      if (idx > 0) {
        doc.save().lineWidth(0.8).strokeColor(COLORS.line)
          .moveTo(cx0 - 12, stripY + 22).lineTo(cx0 - 12, stripY + stripH - 18)
          .stroke().restore();
      }
      const codeStr = String(it.category_code || '-');
      const fullLabel = CATEGORY_LABELS[codeStr] || it.category_name || '';
      const codeFontSize = displayItems.length >= 4 || codeStr.length > 10 ? 10.5 : 13;
      doc.fillColor(COLORS.blue).font('Helvetica-Bold').fontSize(codeFontSize)
        .text(codeStr, cx0, stripY + 18, { lineBreak: false });
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(displayItems.length >= 4 ? 8 : 8.5)
        .text(fullLabel, cx0, stripY + 35, { width: colW - 10, lineBreak: false });
      doc.fillColor(COLORS.ink).font('Times-Bold').fontSize(35)
        .text(String(it.score ?? 0), cx0, stripY + 54, { width: colW - 14, lineBreak: false });
      const pgText = `PG: ${it.passing_grade ?? '-'}`;
      const stText = it.passed ? 'LULUS PG' : 'BELUM PG';
      doc.fillColor(it.passed ? COLORS.emerald : COLORS.amber).font('Helvetica-Bold').fontSize(8)
        .text(`${pgText}  •  ${stText}`, cx0, stripY + 101, { width: colW - 14, lineBreak: false });
    });

    // Completion Statistics Row
    const mins = Math.floor((result.completion_seconds || 0) / 60);
    const secs = (result.completion_seconds || 0) % 60;
    doc.fillColor(COLORS.slate).font('Helvetica-Bold').fontSize(9)
      .text(
        `Ringkasan Pengerjaan:  Benar ${result.correct_count} Soal  •  Salah ${result.wrong_count} Soal  •  Kosong ${result.unanswered_count} Soal  •  Durasi ${mins} menit ${secs} detik`,
        stripX,
        387,
        { lineBreak: false }
      );

    // Bottom-Left QR Verification Block
    doc.image(qrBuffer, stripX, 421, { width: 72, height: 72 });
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(7.5)
      .text('VERIFIKASI KEASLIAN QR', stripX + 82, 431, { lineBreak: false });
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8)
      .text('Scan kode QR di samping untuk', stripX + 82, 444, { width: 170, lineBreak: false })
      .text('validasi skor online Bintang CASN.', stripX + 82, 455, { width: 170, lineBreak: false });
    doc.fillColor(COLORS.blue).font('Courier-Bold').fontSize(8)
      .text(verificationCode || '-', stripX + 82, 473, { lineBreak: false });

    // Bottom-Right Authority Block: Issue Date + Wet-Ink Stamp + Star Signature
    const sigX = 545;
    const issuedDateStr = new Date(result.created_at || Date.now()).toLocaleDateString('id-ID', { dateStyle: 'long' });
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(8.5)
      .text(`Jakarta, ${issuedDateStr}`, sigX + 22, 409, { lineBreak: false });

    drawWetInkStamp(doc, sigX + 16, 454, 36, -8);
    drawStarSignature(doc, sigX + 36, 434);

    doc.save().lineWidth(1).strokeColor(COLORS.navy)
      .moveTo(sigX + 22, 498).lineTo(sigX + 207, 498)
      .stroke().restore();
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(10)
      .text('Tim Akademik Bintang CASN', sigX + 22, 504, { lineBreak: false });
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8)
      .text('Direktorat Evaluasi & Simulasi CAT', sigX + 22, 517, { lineBreak: false });

    // Disclaimer Footer
    doc.fillColor(COLORS.muted).font('Helvetica-Oblique').fontSize(7.5)
      .text(
        'Catatan: Sertifikat ini merupakan laporan evaluasi mandiri Platform Tryout Bintang CASN dan bukan dokumen resmi kelulusan seleksi ASN/BKN.',
        stripX,
        542,
        { width: stripW, lineBreak: false }
      );

    doc.end();
  });
}

module.exports = { generateCertificateBuffer };
