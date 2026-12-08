import { World } from './schema';

const files = import.meta.glob('/content/**/w*.json', { eager: true, import: 'default' });

export const worlds: World[] = Object.values(files)
  .map((raw) => World.parse(raw))
  .sort((a, b) => a.order - b.order);
