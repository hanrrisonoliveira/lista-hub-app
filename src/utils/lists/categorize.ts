import { normalize } from '../text';

/** Corredores do mercado, na ordem em que aparecem na lista. */
export const CATEGORIES = [
  'produce',
  'bakery',
  'meat',
  'dairy',
  'pantry',
  'frozen',
  'drinks',
  'cleaning',
  'hygiene',
  'pet',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  produce: 'Hortifruti',
  bakery: 'Padaria',
  meat: 'Carnes',
  dairy: 'Laticínios',
  pantry: 'Mercearia',
  frozen: 'Congelados',
  drinks: 'Bebidas',
  cleaning: 'Limpeza',
  hygiene: 'Higiene',
  pet: 'Pet',
  other: 'Outros',
};

// Sem acento e no singular. Expressões vencem palavras soltas.
const PHRASES: [string, Category][] = [
  ['agua sanitaria', 'cleaning'],
  ['pasta de dente', 'hygiene'],
  ['creme dental', 'hygiene'],
  ['creme de leite', 'pantry'],
  ['leite condensado', 'pantry'],
  ['leite de coco', 'pantry'],
  ['batata palha', 'pantry'],
  ['batata congelada', 'frozen'],
  ['papel higienico', 'hygiene'],
  ['papel toalha', 'cleaning'],
  ['sabao em po', 'cleaning'],
  ['fio dental', 'hygiene'],
];

const WORDS: Record<Exclude<Category, 'other'>, string> = {
  produce:
    'abacate abacaxi abobora abobrinha acelga alface alho ameixa banana batata berinjela beterraba brocolis cebola cebolinha cenoura chuchu coentro couve espinafre fruta gengibre goiaba kiwi laranja legume limao maca mamao mandioca manga maracuja melancia melao milho morango ovo pepino pera pessego pimentao quiabo repolho rucula salsa salsinha tangerina tomate uva verdura vagem inhame',
  bakery: 'baguete bisnaguinha bolo broa croissant pao rosca sonho torrada',
  meat: 'acem alcatra bacon bisteca calabresa camarao carne contrafile costela coxa cupim file frango hamburguer linguica lombo maminha moida musculo paleta patinho peito peixe pernil picanha porco salame salmao salsicha sardinha sobrecoxa tilapia presunto mortadela',
  dairy: 'coalhada danone iogurte leite manteiga margarina mussarela muzzarella nata parmesao prato queijo requeijao ricota',
  pantry:
    'achocolatado acucar amido arroz atum aveia azeite azeitona biscoito bolacha cafe caldo catchup cereal chocolate cuscuz doce ervilha extrato farinha farofa feijao fermento fuba gelatina geleia granola grao ketchup lentilha macarrao maionese massa mel miojo molho mostarda nescau oleo oregano pimenta pipoca polvilho sal salgadinho sucrilho tapioca tempero vinagre',
  frozen: 'acai congelado lasanha nugget picole pizza polpa sorvete',
  drinks: 'agua cachaca cerveja cha coca energetico gin guarana isotonico refrigerante suco vinho vodka whisky',
  cleaning:
    'alcool alvejante amaciante balde desinfetante detergente esponja inseticida limpador lixo lustra multiuso pano rodo sabao saponaceo vassoura veja',
  hygiene: 'absorvente algodao barbeador condicionador cotonete desodorante escova fralda lenco sabonete shampoo xampu',
  pet: 'areia cachorro gato petisco racao',
};

const WORD_INDEX = new Map<string, Category>();
for (const category of Object.keys(WORDS) as (keyof typeof WORDS)[]) {
  for (const word of WORDS[category].split(' ')) WORD_INDEX.set(word, category);
}

function singular(word: string): string {
  if (WORD_INDEX.has(word)) return word;
  if (/(o|a)es$/.test(word)) return word.replace(/(o|a)es$/, 'ao');
  if (/res$/.test(word)) return word.slice(0, -2);
  return word.replace(/s$/, '');
}

/** Corredor provável pelo nome. A primeira palavra conhecida decide: "suco de laranja" é bebida. */
export function categorize(name: string, overrides: Readonly<Record<string, Category>> = {}): Category {
  const text = normalize(name);
  if (Object.hasOwn(overrides, text)) return overrides[text];

  const words = text.split(/[^a-z0-9]+/).filter(Boolean).map(singular);
  const joined = ` ${words.join(' ')} `;
  for (const [phrase, category] of PHRASES) {
    if (joined.includes(` ${phrase} `)) return category;
  }
  for (const word of words) {
    const category = WORD_INDEX.get(word);
    if (category) return category;
  }
  return 'other';
}
