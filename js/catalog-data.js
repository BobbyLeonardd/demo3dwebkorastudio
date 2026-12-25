export const FABRICS = [
  {
    id: 'obsidian',
    name: 'Obsidian Noir',
    code: 'FAB-01',
    swatch: '#18181D',
    colorHex: 0x15161b,
    sheenHex: 0x5c5864,
    printInk: '#EFE9DE',
    printMuted: '#C7B8A1',
    accentRim: 0xd99b66,
    note: 'Hitam arang pekat dengan pantulan serat halus dan cahaya tepi tembaga.'
  },
  {
    id: 'ecru',
    name: 'Raw Ecru',
    code: 'FAB-02',
    swatch: '#D8D0C2',
    colorHex: 0xd4ccbe,
    sheenHex: 0xf4efe5,
    printInk: '#17161B',
    printMuted: '#4A4640',
    accentRim: 0xe6c39c,
    note: 'Katun belum diputihkan dengan tekstur benang alami yang terlihat jelas.'
  },
  {
    id: 'umber',
    name: 'Burnt Umber',
    code: 'FAB-03',
    swatch: '#633223',
    colorHex: 0x56281c,
    sheenHex: 0xb97856,
    printInk: '#F4ECE1',
    printMuted: '#D9B59E',
    accentRim: 0xe28c5c,
    note: 'Cokelat tembaga gelap yang menonjolkan lipatan bahu dan kerah.'
  },
  {
    id: 'slate',
    name: 'Deep Moss',
    code: 'FAB-04',
    swatch: '#25312B',
    colorHex: 0x1f2b25,
    sheenHex: 0x768f80,
    printInk: '#EFECE4',
    printMuted: '#B7C4BC',
    accentRim: 0xb7c9bc,
    note: 'Hijau lumut gelap bergaya arsitektural dengan pantulan lembut.'
  }
];

export const GARMENTS = [
  {
    id: 'boxy-tee',
    code: 'KR-01',
    name: 'Heavyweight Boxy Tee',
    category: 'Atasan Esensial',
    price: 685000,
    defaultFabric: 'obsidian',
    weaveType: 'twill',
    gsm: '420 GSM',
    composition: '100% Combed Heavy Cotton',
    cut: 'Drop-shoulder boxy, kerah rib 3.2 cm',
    hardware: 'Pelat kelim kuningan disikat & label tenun leher',
    summary:
      'Kaus berpotongan kotak dengan jatuhan bahu longgar, kerah rib tebal yang tidak mudah melar, serta sablon tipografi punggung bertekstur matte.',
    backLine1: 'KORA',
    backLine2: 'ATELIER / 01',
    backLine3: 'HEAVYWEIGHT 420 GSM',
    chestMark: 'KR.01'
  },
  {
    id: 'atelier-jacket',
    code: 'KR-02',
    name: 'Cropped Atelier Jacket',
    category: 'Luaran Terstruktur',
    price: 1890000,
    defaultFabric: 'umber',
    weaveType: 'wool',
    gsm: '540 GSM',
    composition: '70% Brushed Wool, 30% Technical Twill',
    cut: 'Cropped boxy, kerah lipat berstruktur',
    hardware: 'Ritsleting logam tembaga dua arah & saku miring welt',
    summary:
      'Jaket potong pendek dengan garis bahu tegas, ritsleting logam tembaga di bagian tengah, serta manset rib yang mengunci siluet lengan.',
    backLine1: 'KORA',
    backLine2: 'OUTER / 02',
    backLine3: 'BRUSHED WOOL SHELL',
    chestMark: 'KR.02'
  },
  {
    id: 'shell-hoodie',
    code: 'KR-03',
    name: 'Technical Draped Hoodie',
    category: 'Lapisan Cuaca',
    price: 1450000,
    defaultFabric: 'slate',
    weaveType: 'ripstop',
    gsm: '480 GSM',
    composition: 'Matte Cotton-Nylon Ripstop Blend',
    cut: 'Relaxed sculptural, tudung ganda berlipat',
    hardware: 'Ujung tali aglet kuningan padat & jahitan saku depan',
    summary:
      'Hoodie dengan tudung berstruktur yang tetap berdiri rapi saat tidak dipakai, dilengkapi tali serut berujung kuningan yang ikut berayun mengikuti gerak.',
    backLine1: 'KORA',
    backLine2: 'SHELL / 03',
    backLine3: 'RIPSTOP DRAPE 480',
    chestMark: 'KR.03'
  }
];

export const SIZES = [
  { id: 'S', label: 'S', chest: '114 cm', length: '66 cm', scaleX: 0.94, scaleY: 0.95 },
  { id: 'M', label: 'M', chest: '120 cm', length: '69 cm', scaleX: 1.0, scaleY: 1.0 },
  { id: 'L', label: 'L', chest: '126 cm', length: '72 cm', scaleX: 1.06, scaleY: 1.04 },
  { id: 'XL', label: 'XL', chest: '132 cm', length: '75 cm', scaleX: 1.12, scaleY: 1.08 }
];

export function formatIDR(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(amount);
}
