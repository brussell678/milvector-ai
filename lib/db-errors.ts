// A query that names a column a migration hasn't added yet fails with
// PostgREST PGRST204 or Postgres 42703. Features that need a new column check
// for this and carry on without it until Brandon runs the migration.

export function isMissingColumn(error: { code?: string; message?: string } | null | undefined, column: string): boolean {
  if (!error) return false;
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  return /PGRST204|42703|column/i.test(text) && text.includes(column);
}

// A query on a table a migration hasn't made yet fails with Postgres 42P01 or
// PostgREST PGRST205 (not in the schema cache).
export function isMissingTable(error: { code?: string; message?: string } | null | undefined, table?: string): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const message = error.message ?? "";
  return /relation .* does not exist|schema cache/i.test(message) && (!table || message.includes(table));
}
