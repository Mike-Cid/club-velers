export const THEME_STORAGE_KEY = "cvc-bft";

/** Inline script: apply the last known wind colour before first paint (no flash). */
export const themeBootScript = `try{var b=localStorage.getItem("${THEME_STORAGE_KEY}");if(b)document.documentElement.dataset.bft=b}catch(e){}`;
