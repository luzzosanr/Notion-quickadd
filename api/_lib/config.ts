/** Identifiants Notion (non secrets). La clé est dans la variable d'environnement NOTION_TOKEN. */
export const TASKS_DB = '41a7e5d955968164b9ace086c1bf53cf';
export const IDEAS_DB = '5045cd12291c4bb2af1c21a1b7d20f45';
export const NOTES_PAGE = 'c56d75e733a945c882096dd65296db08';
export const PLANIFIER_PAGE = '42e7e5d955968147b824d961000fb136';

export const NOTION_VERSION = '2022-06-28';
/** Limite d'une requête Vercel ≈ 4,5 Mo ; Notion (plan gratuit) 5 Mo par fichier. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
