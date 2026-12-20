import { SkillResolverService } from './skill-resolver.service';

describe('SkillResolverService', () => {
  const activeSkills = [
    { id: 1, name: 'JavaScript', slug: 'javascript', description: null },
    { id: 2, name: 'React', slug: 'react', description: '[frontend] React - Aliases: reactjs, react.js' },
    { id: 3, name: 'Tailwind CSS', slug: 'tailwind-css', description: null },
    { id: 4, name: 'Node.js', slug: 'node-js', description: null },
    { id: 5, name: 'C#', slug: 'c-sharp', description: null },
    { id: 6, name: 'Graphic Design', slug: 'graphic_design', description: '[design_creative] Graphic Design - Aliases: visual design' },
  ];

  const makeService = () => {
    const findMany = jest.fn().mockResolvedValue(activeSkills);
    const service = new SkillResolverService({ skill: { findMany } } as never);
    return { service, findMany };
  };

  it('maps display names, slugs, description aliases and Vietnamese aliases to Skill IDs', async () => {
    const { service } = makeService();

    await expect(
      service.resolveSkillIds([
        'React.js',
        'Tailwind CSS',
        'JS',
        'nodejs',
        'Thiết kế đồ họa',
        'visual design',
        'react',
        'unknown skill',
      ]),
    ).resolves.toEqual([2, 3, 1, 4, 6]);
  });

  it('queries active skills once and ignores empty or duplicate input', async () => {
    const { service, findMany } = makeService();

    await expect(
      service.resolveSkillIds([' C Sharp ', '', 'c#']),
    ).resolves.toEqual([5]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith({
      where: { deletedAt: null },
      select: { id: true, name: true, slug: true, description: true },
    });
  });

  it('finds catalog skills via Vietnamese alias search', async () => {
    const { service } = makeService();

    await expect(service.searchByAliases('Thiết kế đồ họa')).resolves.toEqual([
      { id: 6, name: 'Graphic Design', slug: 'graphic_design' },
    ]);
  });

  it('does not query when no usable skill name is supplied', async () => {
    const { service, findMany } = makeService();

    await expect(service.resolveSkillIds([' '])).resolves.toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });
});
