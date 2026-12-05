export type ShareLinkId =
  | "whatsapp"
  | "facebook"
  | "x"
  | "telegram"
  | "email";

export interface ShareLink {
  id: ShareLinkId;
  href: string;
}

export interface ShareInput {
  url: string;
  title: string;
}

/** URLs de compartir para redes y correo, con la URL y el título ya codificados. */
export function buildShareLinks({ url, title }: ShareInput): ShareLink[] {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedText = encodeURIComponent(`${title} ${url}`);

  return [
    { id: "whatsapp", href: `https://wa.me/?text=${encodedText}` },
    {
      id: "facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      id: "x",
      href: `https://x.com/intent/post?text=${encodedTitle}&url=${encodedUrl}`,
    },
    {
      id: "telegram",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
    },
    { id: "email", href: `mailto:?subject=${encodedTitle}&body=${encodedText}` },
  ];
}
