import React, { useMemo, useState } from 'react';
import {
  UNIVERSITIES_CATALOG,
  UNIVERSITY_REGION_LABELS,
  UniversityOption,
  UniversityRegion,
  findUniversityOptionByName,
} from '../data/universitiesCatalog';
import { Globe, GraduationCap, Search } from 'lucide-react';

interface UniversityProgramSelectorProps {
  universityValue: string;
  majorValue: string;
  onChangeUniversity: (univName: string) => void;
  onChangeMajor: (majorName: string) => void;
  disabled?: boolean;
  universityLabel?: string;
  majorLabel?: string;
}

const REGION_ORDER: ('ALL' | UniversityRegion)[] = [
  'ALL',
  'INDONESIA_PTN',
  'INDONESIA_KEDINASAN_VOKASI',
  'INDONESIA_PTS',
  'ASIA_TIMUR_TENGAH',
  'EROPA_INGGRIS',
  'AMERIKA_AUSTRALIA',
  'KARIER_WIRAUSAHA',
];

const CUSTOM_UNIV_SENTINEL = '__CUSTOM_UNIV__';
const CUSTOM_MAJOR_SENTINEL = '__CUSTOM_MAJOR__';

export const UniversityProgramSelector: React.FC<UniversityProgramSelectorProps> = ({
  universityValue,
  majorValue,
  onChangeUniversity,
  onChangeMajor,
  disabled = false,
  universityLabel = 'Rencana Perguruan Tinggi / Karier Lanjut (Wajib jika memilih MAUNG)',
  majorLabel = 'Target Program Studi / Bidang Kerja Impian',
}) => {
  const [regionFilter, setRegionFilter] = useState<'ALL' | UniversityRegion>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [forceCustomUniv, setForceCustomUniv] = useState(false);
  const [forceCustomMajor, setForceCustomMajor] = useState(false);

  const matchedUniversity: UniversityOption | undefined = useMemo(
    () => findUniversityOptionByName(universityValue),
    [universityValue]
  );

  const isCustomUnivMode =
    forceCustomUniv || (Boolean(universityValue.trim()) && !matchedUniversity);

  const filteredUniversities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return UNIVERSITIES_CATALOG.filter((u) => {
      if (regionFilter !== 'ALL' && u.region !== regionFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.programs.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [regionFilter, searchTerm]);

  const groupedUniversities = useMemo(() => {
    const groups: { region: UniversityRegion; label: string; items: UniversityOption[] }[] = [];
    const regionKeys: UniversityRegion[] = [
      'INDONESIA_PTN',
      'INDONESIA_KEDINASAN_VOKASI',
      'INDONESIA_PTS',
      'ASIA_TIMUR_TENGAH',
      'EROPA_INGGRIS',
      'AMERIKA_AUSTRALIA',
      'KARIER_WIRAUSAHA',
    ];
    for (const rk of regionKeys) {
      const items = filteredUniversities.filter((u) => u.region === rk);
      if (items.length > 0) {
        groups.push({
          region: rk,
          label: UNIVERSITY_REGION_LABELS[rk],
          items,
        });
      }
    }
    return groups;
  }, [filteredUniversities]);

  const availablePrograms = useMemo(
    () => (matchedUniversity ? matchedUniversity.programs : []),
    [matchedUniversity]
  );

  const isCustomMajorMode =
    forceCustomMajor ||
    isCustomUnivMode ||
    (Boolean(majorValue.trim()) &&
      availablePrograms.length > 0 &&
      !availablePrograms.includes(majorValue));

  const handleSelectUniversity = (val: string) => {
    if (val === CUSTOM_UNIV_SENTINEL) {
      setForceCustomUniv(true);
      onChangeUniversity('');
      onChangeMajor('');
      return;
    }
    setForceCustomUniv(false);
    setForceCustomMajor(false);
    onChangeUniversity(val);
    const nextUniv = UNIVERSITIES_CATALOG.find((u) => u.name === val);
    if (!nextUniv) {
      onChangeMajor('');
    } else if (!nextUniv.programs.includes(majorValue)) {
      onChangeMajor('');
    }
  };

  const handleSelectMajor = (val: string) => {
    if (val === CUSTOM_MAJOR_SENTINEL) {
      setForceCustomMajor(true);
      onChangeMajor('');
      return;
    }
    setForceCustomMajor(false);
    onChangeMajor(val);
  };

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-[#4a0e17] inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#7c1d24]" />
            {universityLabel}
          </label>
          <span className="text-[11px] font-semibold text-[#065f46]">
            {UNIVERSITIES_CATALOG.length} Kampus (Utama Indonesia)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            disabled={disabled}
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as 'ALL' | UniversityRegion)}
            className="w-full px-2.5 py-1.5 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#4a0e17]"
          >
            {REGION_ORDER.map((rk) => (
              <option key={rk} value={rk}>
                {UNIVERSITY_REGION_LABELS[rk]}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-amber-700 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              disabled={disabled}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama kampus / negara / prodi..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c]"
            />
          </div>
        </div>

        <select
          disabled={disabled}
          value={isCustomUnivMode ? CUSTOM_UNIV_SENTINEL : matchedUniversity?.name || ''}
          onChange={(e) => handleSelectUniversity(e.target.value)}
          className="w-full px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#2d160c]"
        >
          <option value="">-- Pilih Perguruan Tinggi / Jalur Karier --</option>
          {groupedUniversities.map((grp) => (
            <optgroup key={grp.region} label={grp.label}>
              {grp.items.map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name} — {u.city} ({u.country})
                </option>
              ))}
            </optgroup>
          ))}
          <option value={CUSTOM_UNIV_SENTINEL}>
            + Lainnya (Tulis nama perguruan tinggi secara manual)
          </option>
        </select>

        {isCustomUnivMode && (
          <div className="space-y-1">
            <input
              type="text"
              disabled={disabled}
              value={universityValue}
              onChange={(e) => onChangeUniversity(e.target.value)}
              placeholder="Ketik nama Perguruan Tinggi / Akademi pilihan Anda..."
              className="w-full px-3 py-2 text-xs border border-amber-400 rounded-lg bg-white text-[#2d160c]"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setForceCustomUniv(false);
                onChangeUniversity('');
              }}
              className="text-[11px] font-semibold text-[#7c1d24] underline"
            >
              Kembali ke daftar Perguruan Tinggi Indonesia &amp; Dunia
            </button>
          </div>
        )}
      </div>

      {/* Cascading Program Studi sesuai Perguruan Tinggi yang dipilih */}
      <div className="p-3.5 rounded-xl bg-white border border-amber-300 space-y-2">
        <label className="text-xs font-bold text-[#4a0e17] inline-flex items-center gap-1.5">
          <GraduationCap className="w-3.5 h-3.5 text-[#7c1d24]" />
          {majorLabel}
        </label>

        {!universityValue.trim() && !matchedUniversity ? (
          <div className="px-3 py-2 rounded-lg bg-amber-50/70 border border-dashed border-amber-300 text-xs text-[#78350f]">
            Pilih Perguruan Tinggi / Karier Lanjut di atas terlebih dahulu untuk menampilkan daftar Program Studi yang tersedia di kampus tersebut.
          </div>
        ) : matchedUniversity && !isCustomMajorMode ? (
          <div className="space-y-1.5">
            <div className="text-[11px] text-[#065f46] font-semibold">
              Menampilkan {availablePrograms.length} program studi di {matchedUniversity.shortName} ({matchedUniversity.country}):
            </div>
            <select
              disabled={disabled}
              value={availablePrograms.includes(majorValue) ? majorValue : ''}
              onChange={(e) => handleSelectMajor(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold border border-amber-300 rounded-lg bg-white text-[#2d160c]"
            >
              <option value="">
                -- Pilih Program Studi di {matchedUniversity.shortName} --
              </option>
              {availablePrograms.map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
              <option value={CUSTOM_MAJOR_SENTINEL}>
                + Program studi lain di {matchedUniversity.shortName} (tulis manual)
              </option>
            </select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <input
              type="text"
              disabled={disabled}
              value={majorValue}
              onChange={(e) => onChangeMajor(e.target.value)}
              placeholder={
                matchedUniversity
                  ? `Ketik program studi di ${matchedUniversity.shortName}...`
                  : 'Contoh: Teknik Informatika / Kedokteran / Wirausaha'
              }
              className="w-full px-3 py-2 text-xs border border-amber-300 rounded-lg bg-white text-[#2d160c]"
            />
            {matchedUniversity && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setForceCustomMajor(false)}
                className="text-[11px] font-semibold text-[#7c1d24] underline"
              >
                Pilih dari daftar Program Studi {matchedUniversity.shortName}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
