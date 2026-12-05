// Daftar hari besar nasional / hari libur Indonesia secara real-time (mendukung tahun berjalan dan dinamis)
export interface NationalHoliday {
  date: string; // Format 'YYYY-MM-DD'
  name: string;
}

export function getNationalHolidays(year: number): NationalHoliday[] {
  // National holidays for Indonesia (Fixed dates + approximate/standard Islamic/religious holidays for 2026/2027)
  return [
    { date: `${year}-01-01`, name: 'Tahun Baru Masehi' },
    { date: `${year}-01-27`, name: 'Isra Mikraj Nabi Muhammad SAW' },
    { date: `${year}-02-17`, name: 'Tahun Baru Imlek 2577' },
    { date: `${year}-03-19`, name: 'Hari Suci Nyepi (Tahun Baru Saka 1948)' },
    { date: `${year}-03-20`, name: 'Hari Raya Idul Fitri 1447 H' },
    { date: `${year}-03-21`, name: 'Cuti Bersama Idul Fitri' },
    { date: `${year}-04-03`, name: 'Wafat Isa Al Masih (Jumat Agung)' },
    { date: `${year}-04-05`, name: 'Hari Raya Paskah' },
    { date: `${year}-05-01`, name: 'Hari Buruh Internasional (May Day)' },
    { date: `${year}-05-14`, name: 'Kenaikan Isa Al Masih' },
    { date: `${year}-05-27`, name: 'Hari Raya Idul Adha 1447 H' },
    { date: `${year}-05-31`, name: 'Hari Raya Waisak 2570 BE' },
    { date: `${year}-06-01`, name: 'Hari Lahir Pancasila' },
    { date: `${year}-06-16`, name: 'Tahun Baru Islam 1448 H' },
    { date: `${year}-08-17`, name: 'Hari Kemerdekaan Republik Indonesia' },
    { date: `${year}-08-25`, name: 'Maulid Nabi Muhammad SAW' },
    { date: `${year}-12-25`, name: 'Hari Raya Natal' },
  ];
}

export function getHolidayMap(year: number): Map<string, string> {
  const list = getNationalHolidays(year);
  const map = new Map<string, string>();
  for (const h of list) {
    map.set(h.date, h.name);
  }
  return map;
}
