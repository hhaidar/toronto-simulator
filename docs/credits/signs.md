# Signs and advertising screens

All artwork (sign atlas, screens atlas, adverts, icons, ornaments) is drawn by code in `tools/signs/`. Invented shop names, slogans and advertised brands are fictional; phone numbers are from the 555-01xx range reserved for fiction.

Names of real businesses and streets come from map data: © OpenStreetMap contributors, Open Database Licence (ODbL) 1.0, https://www.openstreetmap.org/copyright. They are set in the open typefaces below. Chains and well-known places have the colours and the general manner of lettering of their real signs (table in `tools/signs/brands.ts`); no logo, emblem, mascot or drawn wordmark is reproduced. All names and trademarks belong to their owners, who have no connection with this project.

What the signs for traffic and parking say, and where, comes from the City of Toronto's by-law schedules (Municipal Code, chapter 950) and its list of red light cameras: contains information licensed under the Open Government Licence – Toronto, see streets.md.

The house numbers over the doors are the City's address points (Open Government Licence – Toronto), see businesses.md.

## Typefaces

All families are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org) and were fetched from https://github.com/google/fonts. The licence text is in `public/fonts/OFL.txt`. Files marked * are only used while drawing the atlas and are not shipped.

| Family | Designer | Copyright | Source |
| --- | --- | --- | --- |
| Archivo | Omnibus-Type | Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo) | https://github.com/google/fonts/tree/main/ofl/archivo |
| Montserrat | Julieta Ulanovsky, Sol Matas, Juan Pablo del Peral, Jacques Le Bailly | Copyright 2011 The Montserrat Project Authors (https://github.com/JulietaUla/Montserrat) | https://github.com/google/fonts/tree/main/ofl/montserrat |
| Jost | Owen Earl | Copyright 2020 The Jost Project Authors (https://github.com/indestructible-type/Jost) | https://github.com/google/fonts/tree/main/ofl/jost |
| Oswald | Vernon Adams, Kalapi Gajjar, Cyreal | Copyright 2016 The Oswald Project Authors (https://github.com/googlefonts/OswaldFont) | https://github.com/google/fonts/tree/main/ofl/oswald |
| Bebas Neue | Ryoichi Tsunekawa | Copyright 2019 The Bebas Neue Project Authors (https://github.com/dharmatype/Bebas-Neue) | https://github.com/google/fonts/tree/main/ofl/bebasneue |
| Anton | Vernon Adams | Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git) | https://github.com/google/fonts/tree/main/ofl/anton |
| Space Grotesk | Florian Karsten | Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk) | https://github.com/google/fonts/tree/main/ofl/spacegrotesk |
| Overpass | Delve Withrington, Dave Bailey, Thomas Jockin | Copyright 2021 The Overpass Project Authors (https://github.com/RedHatOfficial/Overpass) | https://github.com/google/fonts/tree/main/ofl/overpass |
| Unbounded | NaN | Copyright 2022 The Unbounded Project Authors (https://github.com/googlefonts/unbounded) | https://github.com/google/fonts/tree/main/ofl/unbounded |
| Bungee | David Jonathan Ross | Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee) | https://github.com/google/fonts/tree/main/ofl/bungee |
| Bungee Inline | David Jonathan Ross | Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee) | https://github.com/google/fonts/tree/main/ofl/bungeeinline |
| Righteous | Astigmatic | Copyright (c) 2011 by Brian J. Bonislawsky DBA Astigmatic (AOETI) (astigma@astigmatic.com), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/righteous |
| Fredoka | Milena Brandão, Hafontia | Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One) | https://github.com/google/fonts/tree/main/ofl/fredoka |
| Tilt Warp | Andy Clymer | Copyright 2019 The Tilt Project Authors (https://github.com/googlefonts/Tilt-Fonts) | https://github.com/google/fonts/tree/main/ofl/tiltwarp |
| Dela Gothic One | artakana | Copyright 2020 The Dela Gothic Project Authors (https://github.com/syakuzen/DelaGothic) | https://github.com/google/fonts/tree/main/ofl/delagothicone |
| Limelight | Nicole Fally, Sorkin Type | Copyright (c) 2010 by Sorkin Type Co (eben@eyebytes.com) with Reserved Font Name Limelight. This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: http://scripts.sil.org/OFL | https://github.com/google/fonts/tree/main/ofl/limelight |
| Poiret One | Denis Masharov | Copyright 2011 The Poiret One Project Authors (https://github.com/alexeiva/poiretone) | https://github.com/google/fonts/tree/main/ofl/poiretone |
| Monoton | Vernon Adams | Copyright (c) 2011, Vernon Adams (vern@newtypography.co.uk) with Reserved Font Name \'Monoton\'. All rights reserved. | https://github.com/google/fonts/tree/main/ofl/monoton |
| Playfair Display | Claus Eggers Sørensen | Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/playfairdisplay |
| DM Serif Display | Colophon Foundry | Copyright 2014 - 2017 Adobe Systems Incorporated (http://www.adobe.com/), with Reserved Font Name \'Source\'. Copyright 2019 Google LLC. | https://github.com/google/fonts/tree/main/ofl/dmserifdisplay |
| Abril Fatface | TypeTogether | Copyright (c) 2011, Copyright (c) 2011, TypeTogether (www.type-together.com info@type-together.com), with Reserved Font Names \ | https://github.com/google/fonts/tree/main/ofl/abrilfatface |
| Cinzel | Natanael Gama | Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel) | https://github.com/google/fonts/tree/main/ofl/cinzel |
| Libre Caslon Display | Impallari Type | Copyright 2012 The Libre Caslon Display Authors (https://github.com/impallari/Libre-Caslon-Display) | https://github.com/google/fonts/tree/main/ofl/librecaslondisplay |
| Alfa Slab One | JM Solé | Copyright 2016 The Alfa Slab One Project Authors (http://www.jmsole.cl / info@jmsole.cl), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/alfaslabone |
| Rye | Nicole Fally | Copyright (c) 2012, Sorkin Type Co (eben@eyebytes.com) with Reserved Font Name \'Rye\' | https://github.com/google/fonts/tree/main/ofl/rye |
| Grenze Gotisch | Omnibus-Type | Copyright 2020 The Grenze Gotisch Project Authors (https://github.com/Omnibus-Type/Grenze-Gotisch) | https://github.com/google/fonts/tree/main/ofl/grenzegotisch |
| Pacifico | Vernon Adams, Jacques Le Bailly, Botjo Nikoltchev, Ani Petrova | Copyright 2018 The Pacifico Project Authors (https://github.com/googlefonts/Pacifico) | https://github.com/google/fonts/tree/main/ofl/pacifico |
| Lobster | Impallari Type | Copyright 2010 The Lobster Project Authors (https://github.com/impallari/The-Lobster-Font), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/lobster |
| Kaushan Script | Impallari Type | Copyright (c) 2011, Pablo Impallari (www.impallari.com/impallari@gmail.com), Copyright (c) 2011, Igino Marini. (www.ikern.com/mail@iginomarini.com), with Reserved Font Name Kaushan Script. | https://github.com/google/fonts/tree/main/ofl/kaushanscript |
| Oleo Script | soytutype fonts | Copyright (c) 2012, Soytutype (contact@soytutype.com.ar/soytutype@gmail.com), with reserved fontname \'Oleo\' | https://github.com/google/fonts/tree/main/ofl/oleoscript |
| Mr Dafoe | Sudtipos | Copyright (c) 2004 Alejandro Paul (sudtipos@sudtipos.com), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/mrdafoe |
| Grand Hotel | Astigmatic | Copyright (c) 2012 by Brian J. Bonislawsky DBA Astigmatic (AOETI) (astigma@astigmatic.com), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/grandhotel |
| Sacramento | Astigmatic | Copyright (c) 2012 by Brian J. Bonislawsky DBA Astigmatic (AOETI) (astigma@astigmatic.com), with Reserved Font Name \'Sacramento\' | https://github.com/google/fonts/tree/main/ofl/sacramento |
| Playball | Robert Leuschke | Copyright 2011 The Playball Project Authors (https://github.com/googlefonts/play-ball) | https://github.com/google/fonts/tree/main/ofl/playball |
| Tilt Neon | Andy Clymer | Copyright 2019 The Tilt Project Authors (https://github.com/googlefonts/Tilt-Fonts) | https://github.com/google/fonts/tree/main/ofl/tiltneon |
| Cabin Sketch | Impallari Type | Copyright 2011 The Cabin Project Authors (impallari@gmail.com), with Reserved Font Name \ | https://github.com/google/fonts/tree/main/ofl/cabinsketch |
| Fredericka the Great | Tart Workshop | Copyright (c) 2011 by Font Diner, Inc DBA Tart Workshop (diner@fontdiner.com) with Reseved Font Name \ | https://github.com/google/fonts/tree/main/ofl/frederickathegreat |
| Amatic SC | Vernon Adams, Ben Nathan, Thomas Jockin | Copyright 2015 The Amatic SC Project Authors (https://github.com/googlefonts/AmaticSC) | https://github.com/google/fonts/tree/main/ofl/amaticsc |
| Caveat Brush | Impallari Type | Copyright 2015 Google Inc. All Rights Reserved. | https://github.com/google/fonts/tree/main/ofl/caveatbrush |
| Noto Sans TC * | Google | (c) 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'. | https://github.com/google/fonts/tree/main/ofl/notosanstc |
| Noto Serif TC * | Google | (c) 2017-2024 Adobe (http://www.adobe.com/). | https://github.com/google/fonts/tree/main/ofl/notoseriftc |
| LXGW WenKai TC * | LXGW | Copyright 2024 The LXGW WenKai Project Authors (https://github.com/lxgw/LxgwWenkaiTC) | https://github.com/google/fonts/tree/main/ofl/lxgwwenkaitc |
