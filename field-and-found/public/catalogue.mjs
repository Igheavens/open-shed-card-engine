export const products = [
  ['orbit','Orbit 6.1 Smartphone','Phones',429,'phone','A 128 GB smartphone with a 6.1-inch display and dual rear cameras.','Orbit'],
  ['studio','Studio 14 Laptop','Laptops',749,'laptop','A compact 14-inch laptop with 16 GB memory and a 512 GB SSD.'],
  ['cedar','Cedar & Amber Eau de Parfum','Perfumes',54,'perfume','Warm amber and cedarwood with a soft vanilla finish. 50 ml.'],
  ['woven','Woven Cotton Throw','Household',36,'home','A soft cotton throw for the sofa or foot of the bed. 130 × 170 cm.'],
  ['herb','Windowsill Herb Kit','Gardening',24,'garden','Three pots, growing discs and seeds for basil, parsley and chives.'],
  ['orbit-plus','Orbit Plus Smartphone','Phones',579,'phone2','A large-screen smartphone with 256 GB storage and an OLED display.','Orbit'],
  ['nova','Nova Compact Smartphone','Phones',349,'phone2','A compact 128 GB smartphone with a 6-inch display.','Nova'],
  ['orbit-case','Orbit 6.1 Grip Case','Phones',18,null,'A flexible protective case for the Orbit 6.1.'],
  ['usb-charger','USB-C Wall Charger','Phones',22,null,'A 30 W USB-C wall charger with a UK plug.'],
  ['workroom','Workroom 16 Laptop','Laptops',999,'laptop2','A 16-inch laptop with 32 GB memory and a 1 TB SSD.'],
  ['bloom','Citrus Bloom Eau de Parfum','Perfumes',49,'perfume2','Bergamot, orange blossom and white musk. 50 ml.'],
  ['baskets','Natural Storage Basket Set','Household',32,'home2','Two woven baskets to organise shelves, blankets or everyday essentials.'],
  ['planter','Terrace Planter Set','Gardening',46,'garden2','Three lightweight outdoor pots with drainage holes for patio planting.']
].map(([id,name,department,price,photo,description,make]) => ({id,name,department,price,photo,description,make}));

export function matchesQuery(product, query) {
  return [product.name, product.department, product.description]
    .some(value => value.toLowerCase().includes(query));
}
