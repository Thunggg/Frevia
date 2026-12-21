import { Injectable } from '@nestjs/common';

import { PrismaService } from './prisma.service';

export type ResolvedSkill = {
  id: number;
  name: string;
  slug: string;
};

type CatalogSkillRow = ResolvedSkill & {
  description?: string | null;
};

@Injectable()
export class SkillResolverService {
  /**
   * Maps common abbreviations, punctuation variants, and Vietnamese phrases
   * (normalized via `normalizeSkillName`) to canonical catalog lookup keys.
   */
  private readonly skillAliases: Readonly<Record<string, string>> = {
    js: 'javascript',
    ts: 'typescript',
    reactjs: 'react',
    nodejs: 'nodejs',
    postgres: 'postgresql',
    postgresdb: 'postgresql',
    mongo: 'mongodb',
    nextjs: 'nextjs',
    vuejs: 'vuejs',
    angularjs: 'angular',
    expressjs: 'express',
    dotnet: 'net',
    csharp: 'c#',
    cpp: 'c++',
    // Vietnamese aliases -> canonical taxonomy slug/name keys
    thietkedohoa: 'graphicdesign',
    dohoa: 'graphicdesign',
    thietkeuiux: 'uxdesign',
    thietkegiaodien: 'uxdesign',
    thietkelogo: 'logodesign',
    nhandienthuonghieu: 'brandingidentity',
    chinhsuavideo: 'videoediting',
    dungphim: 'videoediting',
    chinhsuaanh: 'photoshop',
    thietke3d: '3dmodeling',
    ketoan: 'financialaccounting',
    ketoantaichinh: 'financialaccounting',
    ketoantonghop: 'financialaccounting',
    ketoanquantri: 'managerialaccounting',
    ketoanthue: 'taxaccounting',
    khaibaothue: 'taxaccounting',
    thuethunhapcanhan: 'personalincometax',
    thuetncn: 'personalincometax',
    thuegiatrigiatang: 'vatcompliance',
    thuegtgt: 'vatcompliance',
    kiemtoan: 'auditinginternalaudit',
    misa: 'misaaccounting',
    phanmemmisa: 'misaaccounting',
    bravo: 'bravoaccounting',
    soanthaohopdong: 'contractdraftingreview',
    hopdonglaodong: 'laborcontracts',
    baohiemxahoi: 'socialinsurancebhxh',
    bhxh: 'socialinsurancebhxh',
    tiepthiso: 'digitalmarketing',
    quangcaofacebook: 'facebookads',
    quangcaogoogle: 'googleads',
    quangcaotiktok: 'tiktokmarketing',
    tiepthimangxahoi: 'socialmediamarketing',
    quantrifanpage: 'socialmediamanagement',
    toiuuhoacongcutimkiem: 'seo',
    vietbaichuanseo: 'seocontentwriting',
    vietcontent: 'contentwriting',
    vietnoidung: 'contentwriting',
    vietquangcao: 'copywriting',
    biendich: 'translationenvi',
    phiendich: 'translationenvi',
    dichthuat: 'translationenvi',
    dichthuatanhviet: 'translationenvi',
    quanlyduan: 'projectmanagementgeneral',
    quantriduan: 'projectmanagementgeneral',
    quanlysanpham: 'productmanagement',
    phantichnghiepvu: 'businessanalysis',
    phantichkinhdoanh: 'businessanalysis',
    phantichdulieu: 'dataanalytics',
    kysudulieu: 'dataengineering',
    nhaplieu: 'dataentry',
    quantrinhansu: 'humanresourcesgeneral',
    quanlynhansu: 'humanresourcesgeneral',
    tuyendung: 'recruitmenttalentacquisition',
    tuyendungit: 'itrecruitmentheadhunting',
    tinhluong: 'payrolladministration',
    hanhchinhvanphong: 'administrativesupport',
    chamsockhachhang: 'customersupport',
    banhangb2b: 'b2bsales',
    banhangb2c: 'b2csales',
    chuoicungung: 'supplychainlogistics',
    tinhocvanphong: 'microsoftoffice',
    kiemthuphanmem: 'manualtesting',
    kiemthuthucong: 'manualtesting',
    kiemthutudong: 'automationtesting',
    kiemthuapi: 'apitesting',
  };

  constructor(private readonly prisma: PrismaService) {}

  private extractDescriptionAliases(description?: string | null): string[] {
    if (!description) return [];
    const markerIdx = description.indexOf('Aliases:');
    if (markerIdx === -1) return [];
    return description
      .slice(markerIdx + 'Aliases:'.length)
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private buildLookupMap(skills: readonly CatalogSkillRow[]): Map<string, ResolvedSkill> {
    const skillsByLookupKey = new Map<string, ResolvedSkill>();

    // Pass 1: canonical names and slugs always take precedence
    for (const skill of skills) {
      const resolved: ResolvedSkill = {
        id: skill.id,
        name: skill.name,
        slug: skill.slug,
      };
      for (const value of [skill.name, skill.slug]) {
        const key = this.normalizeSkillName(value);
        if (key && !skillsByLookupKey.has(key)) {
          skillsByLookupKey.set(key, resolved);
        }
      }
    }

    // Pass 2: aliases embedded in seeded taxonomy descriptions (`- Aliases: ...`)
    for (const skill of skills) {
      const resolved: ResolvedSkill = {
        id: skill.id,
        name: skill.name,
        slug: skill.slug,
      };
      for (const alias of this.extractDescriptionAliases(skill.description)) {
        const key = this.normalizeSkillName(alias);
        if (key && !skillsByLookupKey.has(key)) {
          skillsByLookupKey.set(key, resolved);
        }
      }
    }

    return skillsByLookupKey;
  }

  /**
   * Resolve a single skill name to an existing Skill record.
   *
   * Returns null when the skill cannot be resolved.
   */
  async resolveSkill(skillName: string): Promise<ResolvedSkill | null> {
    return (await this.resolveSkills([skillName]))[0] ?? null;
  }

  /**
   * Resolve multiple skill names.
   *
   * Duplicated skills are removed.
   * Unknown skills are ignored.
   */
  async resolveSkills(skillNames: readonly string[]): Promise<ResolvedSkill[]> {
    const lookupKeys = skillNames
      .filter((skillName): skillName is string => typeof skillName === 'string')
      .map((skillName) => this.normalizeSkillName(skillName))
      .filter(Boolean);

    if (!lookupKeys.length) {
      return [];
    }

    // One query avoids an N-times full catalog scan when an AI returns a list.
    const skills = (await this.prisma.skill.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, slug: true, description: true },
    })) as CatalogSkillRow[];
    const skillsByLookupKey = this.buildLookupMap(skills);

    const resolved = new Map<number, ResolvedSkill>();
    for (const lookupKey of lookupKeys) {
      const canonicalKey = this.skillAliases[lookupKey] ?? lookupKey;
      // Prefer an explicit catalog name/slug before falling back to an alias.
      const skill =
        skillsByLookupKey.get(lookupKey) ?? skillsByLookupKey.get(canonicalKey);
      if (skill) resolved.set(skill.id, skill);
    }

    return [...resolved.values()];
  }

  /**
   * Resolve a list of skill names and keep the mapping back to the input.
   *
   * Each entry exposes the original name (trimmed) plus the catalog skill it
   * resolved to, or null when the name could not be resolved. Useful when the
   * caller needs to merge AI-extracted skill names with catalog skills while
   * keeping per-name metadata.
   */
  async resolveSkillEntries(
    skillNames: readonly string[],
  ): Promise<{ name: string; skill: ResolvedSkill | null }[]> {
    const names = skillNames
      .filter((skillName): skillName is string => typeof skillName === 'string')
      .map((skillName) => skillName.trim())
      .filter(Boolean);

    if (!names.length) {
      return [];
    }

    const lookupKeys = names.map((name) => this.normalizeSkillName(name));
    const skills = (await this.prisma.skill.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, slug: true, description: true },
    })) as CatalogSkillRow[];
    const skillsByLookupKey = this.buildLookupMap(skills);

    return names.map((name, index) => {
      const lookupKey = lookupKeys[index];
      if (!lookupKey) {
        return { name, skill: null };
      }
      const canonicalKey = this.skillAliases[lookupKey] ?? lookupKey;
      const skill =
        skillsByLookupKey.get(lookupKey) ?? skillsByLookupKey.get(canonicalKey);
      return { name, skill: skill ?? null };
    });
  }

  /**
   * Find catalog skills matching a search term via aliases (including Vietnamese phrases).
   */
  async searchByAliases(search: string): Promise<ResolvedSkill[]> {
    const normalized = this.normalizeSkillName(search);
    if (!normalized) return [];

    const matchedTargets = new Set<string>();
    for (const [aliasKey, targetKey] of Object.entries(this.skillAliases)) {
      if (aliasKey === normalized || aliasKey.includes(normalized) || normalized.includes(aliasKey)) {
        matchedTargets.add(targetKey);
      }
    }
    if (!matchedTargets.size) return [];

    const skills = (await this.prisma.skill.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, slug: true, description: true },
    })) as CatalogSkillRow[];
    const skillsByLookupKey = this.buildLookupMap(skills);

    const out = new Map<number, ResolvedSkill>();
    for (const targetKey of matchedTargets) {
      const skill = skillsByLookupKey.get(targetKey);
      if (skill) out.set(skill.id, skill);
    }
    return [...out.values()];
  }

  /**
   * Resolve skills and return only their database IDs.
   *
   * Useful when creating FreelancerSkill or JobSkill records.
   */
  async resolveSkillIds(skillNames: readonly string[]) {
    const skills = await this.resolveSkills(skillNames);

    return skills.map((skill) => skill.id);
  }

  /**
   * Accent-, punctuation-, and whitespace-insensitive matching lets "React.js",
   * "react js", "Thiết kế đồ họa", and the slug "react-js" resolve consistently.
   * C# and C++ retain their meaningful characters.
   */
  normalizeSkillName(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .normalize('NFKC')
      .toLocaleLowerCase()
      .trim()
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[._\-/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s/g, '');
  }
}
