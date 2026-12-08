// A query that names a column a migration hasn't added yet fails with
// PostgREST PGRST204 or Postgres 42703. Features that need a new column check
// for this and carry on without it until Brandon runs the migration.

export function isMissingColumn(error: { code?: string; message?: string } | null | undefined, column: string): boolean {
  if (!error) return false;
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  return /PGRST204|42703|column/i.test(text) && text.includes(column);
}
