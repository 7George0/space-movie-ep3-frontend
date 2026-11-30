
import { afterEach, describe, expect, it, vi } from "vitest";
import { subirImagen } from "../services/imagenesService";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Servicio de imágenes", () => {
  it("envía una imagen y recibe su URL", async () => {
    vi.stubEnv("VITE_IMG_UPLOAD_URL", "https://ejemplo.test/subir");
    vi.stubEnv("VITE_IMG_UPLOAD_CAMPO", "archivo");

    const fetchSimulado = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        url: "https://i.ibb.co/ejemplo/poster.png"
      })
    });

    vi.stubGlobal("fetch", fetchSimulado);

    const archivo = new File(
      ["imagen de prueba"],
      "poster.png",
      { type: "image/png" }
    );

    const url = await subirImagen(archivo, "token-de-prueba");

    expect(url).toBe("https://i.ibb.co/ejemplo/poster.png");

    const [destino, opciones] = fetchSimulado.mock.calls[0];

    expect(destino).toBe("https://ejemplo.test/subir");
    expect(opciones.method).toBe("POST");
    expect(opciones.body.get("archivo").name).toBe("poster.png");
    expect(opciones.headers.Authorization).toBe("Bearer token-de-prueba");
  });

  it("avisa cuando falta configurar el endpoint", async () => {
    vi.stubEnv("VITE_IMG_UPLOAD_URL", "");

    await expect(
      subirImagen(new File(["imagen"], "poster.png"))
    ).rejects.toThrow("Falta configurar la conexión");
  });
});
