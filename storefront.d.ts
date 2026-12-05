/** The two universal scripts expose the same catalog/engine to classic browser scripts and CommonJS. */
declare const WebMorph: typeof import("./webmorph.js");
interface CatalogItem {
  id:string; name:string; brand:string; price:number; img:string;
  use?:string; take?:string; source?:string; sourceLabel?:string; notes?:string;
  cpu?:string; ram?:number; ssd?:number; battery?:string; screen?:string; gpu?:string;
  weight?:string; ports?:string; os?:string; wireless?:string;
  capacity?:number; sleeve?:string; pockets?:string; dimensions?:string; material?:string; packing?:string[];
  design?:string; colors?:string[]; colorLabels?:string[]; variants?:string[];
  sizes?:number[]; sizesByColor?:Record<string,number[]>; sizeSystem?:string; fit?:string; details?:Record<string,string>;
}
declare const products: Record<string,CatalogItem[]>;
declare const manufacturerCatalog: typeof products;
declare const originalProducts: CatalogItem[];
