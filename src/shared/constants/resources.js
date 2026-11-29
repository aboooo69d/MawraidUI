const RESOURCE_THEME_BY_SLUG = new Map([
  ['gaz', 'gas'],
  ['gas', 'gas'],
  // The stock API also uses the Gas subtype as type.slug.
  ['refill', 'gas'],
  ['exchange', 'gas'],
  ['water', 'water'],
  ['fuel', 'fuel'],
])

export function getResourceTheme(slug) {
  return RESOURCE_THEME_BY_SLUG.get(String(slug ?? '').trim().toLowerCase())
}
