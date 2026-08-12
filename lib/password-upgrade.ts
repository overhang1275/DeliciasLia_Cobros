type UpdateMany = (args: {
  where: { id: number; passwordHash: string };
  data: { passwordHash: string };
}) => Promise<unknown>;

export function upgradePasswordHash(updateMany: UpdateMany, id: number, originalHash: string, passwordHash: string) {
  return updateMany({
    where: { id, passwordHash: originalHash },
    data: { passwordHash }
  });
}
