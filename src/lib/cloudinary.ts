// Envoi d'images produit vers Cloudinary (même mécanisme que ProductForm).
// Le preset est un preset d'envoi non signé côté client : ce n'est pas un
// secret, mais il ne doit autoriser que l'envoi d'images dans le dossier
// de la boutique (à vérifier dans les réglages Cloudinary).
const CLOUDINARY_CLOUD_NAME = 'dm6yuokre';
const CLOUDINARY_UPLOAD_PRESET = 'sonko_shop';

export async function uploadProductImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: formData },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.secure_url) {
    throw new Error(
      result?.error?.message || "L'envoi de l'image a échoué. Vérifie ta connexion et réessaie.",
    );
  }
  return result.secure_url as string;
}

export async function uploadProductImages(files: File[]): Promise<string[]> {
  return Promise.all(files.map((file) => uploadProductImage(file)));
}
