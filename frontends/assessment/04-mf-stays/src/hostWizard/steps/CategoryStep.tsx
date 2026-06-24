import { IconCardPicker } from '../components/IconCardPicker';
import type { CatalogCategory } from '../catalogs';

type Props = {
  catalog: CatalogCategory[];
  value: string;
  onChange: (categoryId: string) => void;
};

export function CategoryStep({ catalog, value, onChange }: Props) {
  return <IconCardPicker options={catalog} value={value} onChange={onChange} columns={3} />;
}
