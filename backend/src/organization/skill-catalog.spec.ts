import { findOrCreateSkill } from './prisma-organization.repository.js';

describe('findOrCreateSkill', () => {
  it('reuses a globally catalogued skill using its case-insensitive normalized name', async () => {
    const existingSkill = {
      id: 7,
      name: 'Market',
      normalizedName: 'market',
    };
    const upsert = jest.fn().mockResolvedValue(existingSkill);
    const tx = {
      orm: {
        public: {
          Skill: { upsert },
        },
      },
    };

    await expect(findOrCreateSkill(tx, '  MARKET  ')).resolves.toEqual(
      existingSkill,
    );
    expect(upsert.mock.calls).toEqual([
      [
        {
          create: { name: 'MARKET', normalizedName: 'market' },
          update: { normalizedName: 'market' },
          conflictOn: { normalizedName: 'market' },
        },
      ],
    ]);
  });
});
