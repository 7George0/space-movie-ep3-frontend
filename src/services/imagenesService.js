
export async function subirImagen(archivo, token) {
  const urlSubida = import.meta.env.VITE_IMG_UPLOAD_URL;
  const campo = import.meta.env.VITE_IMG_UPLOAD_CAMPO || "archivo";

  if (!urlSubida) {
    throw new Error(
      "Falta configurar la conexión para subir imágenes."
    );
  }

  const formData = new FormData();
  formData.append(campo, archivo);

  const respuesta = await fetch(urlSubida, {
    method: "POST",
    headers: token
      ? { Authorization: `Bearer ${token}` }
      : {},
    body: formData
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.mensaje ||
      datos?.error ||
      "No se pudo subir la imagen."
    );
  }

  const url = datos?.url ?? datos?.data?.url;

  if (typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error("El servidor no devolvió una URL válida.");
  }

  return url;
}
