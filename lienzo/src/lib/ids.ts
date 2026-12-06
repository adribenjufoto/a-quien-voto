import { customAlphabet } from 'nanoid'

const gen = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 14)
export const newId = (): string => gen()
