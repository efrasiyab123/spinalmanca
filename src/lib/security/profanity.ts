const BAD_WORDS = [
  "amk",
  "amq",
  "aq",
  "orospu",
  "piç",
  "pic",
  "siktir",
  "sikeyim",
  "sikerim",
  "göt",
  "got",
  "yarrak",
  "mal",
  "salak",
  "aptal",
  "kahpe",
  "pezevenk",
  "fuck",
  "shit",
  "bitch",
  "asshole",
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ğüşıöç]/gi, "");
}

export function containsProfanity(text: string): boolean {
  const normalized = normalize(text);
  if (!normalized) return false;
  return BAD_WORDS.some(
    (word) => normalized.includes(normalize(word)) || normalized === normalize(word)
  );
}

export function validateStudentName(firstName: string, lastName: string): string | null {
  const full = `${firstName} ${lastName}`;
  if (containsProfanity(full)) {
    return "Uygunsuz ifade kullanılamaz";
  }
  if (firstName.trim().length < 2 || lastName.trim().length < 2) {
    return "Ad ve soyad en az 2 karakter olmalı";
  }
  return null;
}
