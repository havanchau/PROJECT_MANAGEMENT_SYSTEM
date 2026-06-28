import { BadRequestException } from '@nestjs/common';

export const PROJECT_KEY_PATTERN = /^[A-Z0-9]{2,10}$/;

export const isValidProjectKey = (key: string): boolean => PROJECT_KEY_PATTERN.test(key);

export const generateProjectKey = (name: string): string => {
  const normalized = name
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .trim();
  const words = normalized.split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    throw new BadRequestException('Project name must contain at least one word');
  }

  const firstWord = words[0] as string;
  const rawKey =
    words.length === 1
      ? firstWord.substring(0, 3).toUpperCase()
      : words.map((word) => word[0]).join('').toUpperCase();

  return rawKey.padEnd(2, 'X').substring(0, 10);
};
