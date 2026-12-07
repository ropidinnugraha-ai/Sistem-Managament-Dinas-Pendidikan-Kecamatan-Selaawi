// Daftar hari libur nasional dan cuti bersama Indonesia (berdasarkan SKB 3 Menteri 2025-2027 + tanggal tetap tahunan)
export interface NationalHoliday {
  date: string; // Format 'YYYY-MM-DD'
  name: string;
}

const HOLIDAYS_BY_YEAR: Record<number, Array<{ md: string; name: string }>> = {
  2025: [
    { md: '01-01', name: 'Tahun Baru 2025 Masehi' },
    { md: '01-27', name: 'Isra Mikraj Nabi Muhammad SAW' },
    { md: '01-29', name: 'Tahun Baru Imlek 2576 Kongzili' },
    { md: '03-29', name: 'Hari Suci Nyepi (Tahun Baru Saka 1947)' },
    { md: '03-31', name: 'Hari Raya Idulfitri 1446 H' },
    { md: '04-01', name: 'Hari Raya Idulfitri 1446 H' },
    { md: '04-18', name: 'Wafat Yesus Kristus (Jumat Agung)' },
    { md: '04-20', name: 'Kebangkitan Yesus Kristus (Paskah)' },
    { md: '05-01', name: 'Hari Buruh Internasional' },
    { md: '05-12', name: 'Hari Raya Waisak 2569 BE' },
    { md: '05-29', name: 'Kenaikan Yesus Kristus' },
    { md: '06-01', name: 'Hari Lahir Pancasila' },
    { md: '06-06', name: 'Hari Raya Iduladha 1446 H' },
    { md: '06-27', name: 'Tahun Baru Islam 1447 H' },
    { md: '08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
    { md: '09-05', name: 'Maulid Nabi Muhammad SAW' },
    { md: '12-25', name: 'Kelahiran Yesus Kristus (Natal)' },
  ],
  2026: [
    { md: '01-01', name: 'Tahun Baru 2026 Masehi' },
    { md: '01-16', name: 'Isra Mikraj Nabi Muhammad SAW' },
    { md: '02-17', name: 'Tahun Baru Imlek 2577 Kongzili' },
    { md: '03-19', name: 'Hari Suci Nyepi (Tahun Baru Saka 1948)' },
    { md: '03-21', name: 'Hari Raya Idulfitri 1447 H' },
    { md: '03-22', name: 'Hari Raya Idulfitri 1447 H' },
    { md: '04-03', name: 'Wafat Yesus Kristus (Jumat Agung)' },
    { md: '04-05', name: 'Kebangkitan Yesus Kristus (Paskah)' },
    { md: '05-01', name: 'Hari Buruh Internasional' },
    { md: '05-14', name: 'Kenaikan Yesus Kristus' },
    { md: '05-27', name: 'Hari Raya Iduladha 1447 H' },
    { md: '05-31', name: 'Hari Raya Waisak 2570 BE' },
    { md: '06-01', name: 'Hari Lahir Pancasila' },
    { md: '06-16', name: 'Tahun Baru Islam 1448 H' },
    { md: '08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
    { md: '08-25', name: 'Maulid Nabi Muhammad SAW' },
    { md: '12-25', name: 'Kelahiran Yesus Kristus (Natal)' },
  ],
  2027: [
    { md: '01-01', name: 'Tahun Baru 2027 Masehi' },
    { md: '01-05', name: 'Isra Mikraj Nabi Muhammad SAW 1448 H' },
    { md: '02-06', name: 'Tahun Baru Imlek 2578 Kongzili' },
    { md: '03-08', name: 'Hari Suci Nyepi (Tahun Baru Saka 1949)' },
    { md: '03-10', name: 'Hari Raya Idulfitri 1448 H' },
    { md: '03-11', name: 'Hari Raya Idulfitri 1448 H' },
    { md: '03-26', name: 'Wafat Yesus Kristus (Jumat Agung)' },
    { md: '03-28', name: 'Kebangkitan Yesus Kristus (Paskah)' },
    { md: '05-01', name: 'Hari Buruh Internasional' },
    { md: '05-06', name: 'Kenaikan Yesus Kristus' },
    { md: '05-17', name: 'Hari Raya Iduladha 1448 H' },
    { md: '05-20', name: 'Hari Raya Waisak 2571 BE' },
    { md: '06-01', name: 'Hari Lahir Pancasila' },
    { md: '06-06', name: 'Tahun Baru Islam 1449 H' },
    { md: '08-15', name: 'Maulid Nabi Muhammad SAW' },
    { md: '08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
    { md: '12-25', name: 'Kelahiran Yesus Kristus (Natal)' },
    { md: '12-26', name: 'Isra Mikraj Nabi Muhammad SAW 1449 H' },
  ],
};

const FIXED_ANNUAL_HOLIDAYS: Array<{ md: string; name: string }> = [
  { md: '01-01', name: 'Tahun Baru Masehi' },
  { md: '05-01', name: 'Hari Buruh Internasional' },
  { md: '06-01', name: 'Hari Lahir Pancasila' },
  { md: '08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
  { md: '12-25', name: 'Hari Raya Natal' },
];

const CUTI_BERSAMA_BY_YEAR: Record<number, Array<{ md: string; name: string }>> = {
  2025: [
    { md: '01-28', name: 'Cuti Bersama Tahun Baru Imlek 2576 Kongzili' },
    { md: '03-28', name: 'Cuti Bersama Hari Suci Nyepi (Tahun Baru Saka 1947)' },
    { md: '04-02', name: 'Cuti Bersama Hari Raya Idulfitri 1446 H' },
    { md: '04-03', name: 'Cuti Bersama Hari Raya Idulfitri 1446 H' },
    { md: '04-04', name: 'Cuti Bersama Hari Raya Idulfitri 1446 H' },
    { md: '04-07', name: 'Cuti Bersama Hari Raya Idulfitri 1446 H' },
    { md: '05-13', name: 'Cuti Bersama Hari Raya Waisak 2569 BE' },
    { md: '05-30', name: 'Cuti Bersama Kenaikan Yesus Kristus' },
    { md: '06-09', name: 'Cuti Bersama Hari Raya Iduladha 1446 H' },
    { md: '12-26', name: 'Cuti Bersama Kelahiran Yesus Kristus (Natal)' },
  ],
  2026: [
    { md: '02-16', name: 'Cuti Bersama Tahun Baru Imlek 2577 Kongzili' },
    { md: '03-18', name: 'Cuti Bersama Hari Suci Nyepi (Tahun Baru Saka 1948)' },
    { md: '03-20', name: 'Cuti Bersama Hari Raya Idulfitri 1447 H' },
    { md: '03-23', name: 'Cuti Bersama Hari Raya Idulfitri 1447 H' },
    { md: '03-24', name: 'Cuti Bersama Hari Raya Idulfitri 1447 H' },
    { md: '05-15', name: 'Cuti Bersama Kenaikan Yesus Kristus' },
    { md: '05-28', name: 'Cuti Bersama Hari Raya Iduladha 1447 H' },
    { md: '12-24', name: 'Cuti Bersama Hari Raya Natal' },
  ],
  2027: [
    { md: '02-05', name: 'Cuti Bersama Tahun Baru Imlek 2578 Kongzili' },
    { md: '03-09', name: 'Cuti Bersama Hari Raya Idulfitri 1448 H' },
    { md: '03-12', name: 'Cuti Bersama Hari Raya Idulfitri 1448 H' },
    { md: '03-15', name: 'Cuti Bersama Hari Raya Idulfitri 1448 H' },
    { md: '03-25', name: 'Cuti Bersama Wafat Yesus Kristus' },
    { md: '05-18', name: 'Cuti Bersama Hari Raya Iduladha 1448 H' },
    { md: '05-19', name: 'Cuti Bersama Hari Raya Waisak 2571 BE' },
    { md: '12-24', name: 'Cuti Bersama Kelahiran Yesus Kristus (Natal)' },
  ],
};

export function getNationalHolidays(year: number): NationalHoliday[] {
  const entries = HOLIDAYS_BY_YEAR[year] ?? FIXED_ANNUAL_HOLIDAYS;
  return entries.map((item) => ({
    date: `${year}-${item.md}`,
    name: item.name,
  }));
}

export function getHolidayMap(year: number): Map<string, string> {
  const list = getNationalHolidays(year);
  const map = new Map<string, string>();
  for (const h of list) {
    map.set(h.date, h.name);
  }
  return map;
}

export function getCutiBersama(year: number): NationalHoliday[] {
  const entries = CUTI_BERSAMA_BY_YEAR[year] ?? [];
  return entries.map((item) => ({
    date: `${year}-${item.md}`,
    name: item.name,
  }));
}

export function getCutiBersamaMap(year: number): Map<string, string> {
  const list = getCutiBersama(year);
  const map = new Map<string, string>();
  for (const c of list) {
    map.set(c.date, c.name);
  }
  return map;
}
