const getFilterValue = <T>(obj: T, path: string) => {
  return path.split(".").reduce<unknown>((acc, key) => (acc as Record<string, unknown> | undefined)?.[key], obj as unknown);
};

/** The items with the search in one of the fields (a path like "title.name"). */
export const filter = <T>(dataToFilter: T[], searchQuery: string, fields: string | readonly string[]): T[] => {
  const lowerQuery = searchQuery.trim().toLowerCase();
  if (!lowerQuery) return dataToFilter;
  const paths = typeof fields === 'string' ? [fields] : fields;

  return dataToFilter.filter(item => paths.some(path => {
    const value = getFilterValue<T>(item, path);
    return value != null && String(value).toLowerCase().includes(lowerQuery);
  }));
}
