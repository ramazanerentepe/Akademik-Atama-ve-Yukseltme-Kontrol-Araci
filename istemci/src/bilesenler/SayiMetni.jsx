/** Sayıyı en çok 2 ondalıkla, Türkçe virgüllü biçimde yazar (118.5 → "118,5"). */
export function sayiMetni(deger) {
  const yuvarlanmis = Math.round((Number(deger) + Number.EPSILON) * 100) / 100;
  return String(yuvarlanmis).replace('.', ',');
}

export default function SayiMetni({ deger }) {
  return <span>{sayiMetni(deger)}</span>;
}
