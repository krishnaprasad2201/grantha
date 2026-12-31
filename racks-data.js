/* Category Bookcases & Scrollable Floors Data for web-app-second
   Uses the EXACT authentic vintage cover & spine classes from web-app:
     cover-taupe | cover-burgundy | cover-forest | cover-navy | cover-ochre | cover-auburn
     spine-classical | spine-label | spine-artdeco | spine-academic | spine-victorian | spine-minimal */

window.FOLIO_RACKS_KEY = 'folio-racks-structure-v2';

window.createDefaultRacksData = function createDefaultRacksData() {
  return {
    activeCategoryId: 'cat-military',
    categories: [
      {
        id: 'cat-inbox',
        name: 'Inbox (to sort)',
        description: 'Fresh PDFs, EPUBs, and loose volumes waiting to be shelved.',
        floors: [
          {
            id: 'fl-inbox-arrivals',
            name: 'New Arrivals',
            tabLabel: 'Inbox · To Sort',
            books: [
              {
                id: 'demo://commonplace',
                title: 'Commonplace Notes',
                subtitle: 'Reading queue & excerpts',
                author: 'Personal Folio',
                year: '2026',
                numPages: 184,
                coverClass: 'cover-taupe',
                spineClass: 'spine-classical',
                emblemIndex: 0,
                excerpt: 'Drop any PDF or EPUB directly onto any floor of a rack—or onto the conveyor belt shelf—to shelve it straight into that category.'
              },
              {
                id: 'demo://meditations',
                title: 'Meditations',
                subtitle: 'Private Notebooks',
                author: 'Marcus Aurelius',
                year: '180 AD',
                numPages: 254,
                coverClass: 'cover-forest',
                spineClass: 'spine-academic',
                emblemIndex: 3,
                excerpt: '“You have power over your mind—not outside events. Realize this, and you will find strength.”'
              },
              {
                id: 'demo://art-of-memory',
                title: 'The Art of Memory',
                subtitle: 'Classical Mnemonics',
                author: 'Frances Yates',
                year: '1966',
                numPages: 416,
                coverClass: 'cover-burgundy',
                spineClass: 'spine-victorian',
                emblemIndex: 4,
                excerpt: 'Memory palaces were built like physical rooms and shelves—each volume placed in vivid light so the mind could walk back and retrieve it effortlessly.'
              }
            ]
          },
          {
            id: 'fl-inbox-queue',
            name: 'Reading Queue',
            tabLabel: 'Up Next',
            books: [
              {
                id: 'demo://zen-archery',
                title: 'In Praise of Shadows',
                subtitle: 'Aesthetics of quiet light',
                author: 'Jun’ichirō Tanizaki',
                year: '1933',
                numPages: 96,
                coverClass: 'cover-ochre',
                spineClass: 'spine-minimal',
                emblemIndex: 5,
                excerpt: 'We find beauty not in the thing itself, but in the patterns of shadows, the light and the darkness, that one thing against another creates.'
              },
              {
                id: 'demo://walden',
                title: 'Walden',
                subtitle: 'Life in the Woods',
                author: 'Henry David Thoreau',
                year: '1854',
                numPages: 352,
                coverClass: 'cover-navy',
                spineClass: 'spine-label',
                emblemIndex: 2,
                excerpt: '“I went to the woods because I wished to live deliberately, to front only the essential facts of life.”'
              }
            ]
          }
        ]
      },
      {
        id: 'cat-literature',
        name: 'Literature',
        description: 'Enduring classics, essays, and collected poetry across centuries.',
        floors: [
          {
            id: 'fl-lit-classics',
            name: 'World Classics',
            tabLabel: 'Classics',
            books: [
              {
                id: 'demo://odyssey',
                title: 'The Odyssey',
                subtitle: 'Epic Poem of Return',
                author: 'Homer',
                year: '725 BC',
                numPages: 420,
                coverClass: 'cover-navy',
                spineClass: 'spine-classical',
                emblemIndex: 0,
                excerpt: '“Sing in me, Muse, and through me tell the story of that man skilled in all ways of contending, the wanderer.”'
              },
              {
                id: 'demo://don-quixote',
                title: 'Don Quixote',
                subtitle: 'Man of La Mancha',
                author: 'M. de Cervantes',
                year: '1605',
                numPages: 863,
                coverClass: 'cover-auburn',
                spineClass: 'spine-victorian',
                emblemIndex: 4,
                excerpt: 'In a village of La Mancha, the name of which I have no desire to call to mind, there lived not long since a gentleman who kept a lance in the rack.'
              },
              {
                id: 'demo://invisible-cities',
                title: 'Invisible Cities',
                subtitle: 'Dialogues of Empire',
                author: 'Italo Calvino',
                year: '1972',
                numPages: 165,
                coverClass: 'cover-forest',
                spineClass: 'spine-artdeco',
                emblemIndex: 2,
                excerpt: 'Cities, like dreams, are made of desires and fears, even if the thread of their discourse is secret and their rules are absurd.'
              },
              {
                id: 'demo://labyrinths',
                title: 'Labyrinths',
                subtitle: 'Selected Stories',
                author: 'J. L. Borges',
                year: '1962',
                numPages: 256,
                coverClass: 'cover-burgundy',
                spineClass: 'spine-label',
                emblemIndex: 5,
                excerpt: '“I have always imagined that Paradise will be a kind of library.”'
              }
            ]
          },
          {
            id: 'fl-lit-essays',
            name: 'Essays & Letters',
            tabLabel: 'Essays & Criticism',
            books: [
              {
                id: 'demo://montaigne',
                title: 'The Essays',
                subtitle: 'Reflections on Living',
                author: 'Michel de Montaigne',
                year: '1580',
                numPages: 520,
                coverClass: 'cover-ochre',
                spineClass: 'spine-academic',
                emblemIndex: 1,
                excerpt: 'I study myself more than any other subject. That is my metaphysics, that is my physics.'
              },
              {
                id: 'demo://emerson',
                title: 'Self-Reliance',
                subtitle: 'First Series',
                author: 'Ralph Waldo Emerson',
                year: '1841',
                numPages: 240,
                coverClass: 'cover-taupe',
                spineClass: 'spine-minimal',
                emblemIndex: 3,
                excerpt: 'What lies behind us and what lies before us are tiny matters compared to what lies within us.'
              }
            ]
          },
          {
            id: 'fl-lit-poetry',
            name: 'Poetry & Verse',
            tabLabel: 'Poetry',
            books: [
              {
                id: 'demo://leaves-grass',
                title: 'Leaves of Grass',
                subtitle: '1855 Edition',
                author: 'Walt Whitman',
                year: '1855',
                numPages: 342,
                coverClass: 'cover-forest',
                spineClass: 'spine-classical',
                emblemIndex: 0,
                excerpt: 'I celebrate myself, and sing myself, and what I assume you shall assume.'
              },
              {
                id: 'demo://four-quartets',
                title: 'Four Quartets',
                subtitle: 'Meditations in Time',
                author: 'T. S. Eliot',
                year: '1943',
                numPages: 128,
                coverClass: 'cover-navy',
                spineClass: 'spine-artdeco',
                emblemIndex: 4,
                excerpt: 'We shall not cease from exploration, and the end of all our exploring will be to arrive where we started.'
              }
            ]
          }
        ]
      },
      {
        id: 'cat-military',
        name: 'Military History',
        description: 'Campaign monographs, classical sources, and operational studies organized by era.',
        floors: [
          {
            id: 'fl-mil-greeks',
            name: 'Ancient Greeks',
            tabLabel: 'Ancient Warfare · Campaign',
            books: [
              {
                id: 'demo://thermopylae',
                title: 'Thermopylae 480 BC',
                subtitle: 'Last Stand at the Hot Gates',
                author: 'R. Morales',
                year: '2019',
                numPages: 248,
                coverClass: 'cover-burgundy',
                spineClass: 'spine-classical',
                emblemIndex: 0,
                excerpt: 'Pinned between steep limestone cliffs and the Malian Gulf, the narrow pass neutralized the Persian advantage in numbers and forced a brutal frontal clash of bronze and ash.'
              },
              {
                id: 'demo://hoplites',
                title: 'Hoplites at War',
                subtitle: 'Classical Phalanx Warfare',
                author: 'P. Cartledge',
                year: '2014',
                numPages: 210,
                coverClass: 'cover-navy',
                spineClass: 'spine-academic',
                emblemIndex: 3,
                excerpt: 'Shoulder to shoulder, bronze shield locked beside bronze shield, the hoplite phalanx turned civic solidarity into decisive battlefield shock.'
              },
              {
                id: 'demo://trireme',
                title: 'The Greek Trireme',
                subtitle: 'Oars, Ram & Tactics',
                author: 'A. Marchetti',
                year: '2018',
                numPages: 184,
                coverClass: 'cover-forest',
                spineClass: 'spine-label',
                emblemIndex: 2,
                excerpt: 'Powered by 170 free citizen rowers seated in three staggered banks, the classical trireme was the swiftest warship of the Mediterranean.'
              },
              {
                id: 'demo://salamis',
                title: 'Salamis 480 BC',
                subtitle: 'The Decisive Sea Battle',
                author: 'A. Marchetti',
                year: '2020',
                numPages: 196,
                coverClass: 'cover-auburn',
                spineClass: 'spine-victorian',
                emblemIndex: 4,
                excerpt: 'Lured into the constricted straits of Salamis at dawn, the larger imperial fleet fouled its own oars while allied triremes struck cleanly along the flanks.'
              },
              {
                id: 'demo://plataea',
                title: 'Plataea 479 BC',
                subtitle: 'Final Coalition Victory',
                author: 'G. Halvorsen',
                year: '2017',
                numPages: 224,
                coverClass: 'cover-ochre',
                spineClass: 'spine-artdeco',
                emblemIndex: 1,
                excerpt: 'In the foothills of Mount Cithaeron, allied Greek armies fought a grueling battle of maneuver, water lines, and infantry endurance.'
              },
              {
                id: 'demo://gaugamela',
                title: 'Gaugamela 331 BC',
                subtitle: 'Triumph of the Wedge',
                author: 'K. Lindqvist',
                year: '2022',
                numPages: 238,
                coverClass: 'cover-taupe',
                spineClass: 'spine-minimal',
                emblemIndex: 5,
                excerpt: 'On the leveled plain north of Arbela, oblique advance opened a single narrow gap through which Macedonian horsemen turned an empire.'
              }
            ]
          },
          {
            id: 'fl-mil-medieval',
            name: 'Crusades & Anglo-Saxons',
            tabLabel: 'Medieval Warfare',
            books: [
              {
                id: 'demo://first-crusade',
                title: 'The First Crusade',
                subtitle: 'From Clermont to Jerusalem',
                author: 'E. Bennett',
                year: '2018',
                numPages: 288,
                coverClass: 'cover-forest',
                spineClass: 'spine-classical',
                emblemIndex: 5,
                excerpt: 'Marching thousands of miles across unfamiliar terrain with fractured command, the expedition endured siege, famine, and arid crossings before reaching the Levant.'
              },
              {
                id: 'demo://hattin',
                title: 'Hattin 1187',
                subtitle: 'Thirst Beneath the Horns',
                author: 'V. Marchetti',
                year: '2020',
                numPages: 234,
                coverClass: 'cover-ochre',
                spineClass: 'spine-label',
                emblemIndex: 1,
                excerpt: 'Cutting off access to the springs of Galilee under July heat, Saladin’s mounted archers wore down the marching column until encirclement at the Horns of Hattin.'
              },
              {
                id: 'demo://acre',
                title: 'Acre 1191',
                subtitle: 'Siege Between Land and Sea',
                author: 'S. Lindqvist',
                year: '2019',
                numPages: 212,
                coverClass: 'cover-burgundy',
                spineClass: 'spine-victorian',
                emblemIndex: 4,
                excerpt: 'For nearly two years, fleets, siege towers, and counter-lines turned the coastal port into the defining engineering struggle of the Third Crusade.'
              },
              {
                id: 'demo://edington',
                title: 'Edington AD 878',
                subtitle: 'Alfred & the Shield-Wall',
                author: 'T. Nordahl',
                year: '2019',
                numPages: 196,
                coverClass: 'cover-navy',
                spineClass: 'spine-academic',
                emblemIndex: 3,
                excerpt: 'Emerging from the marshes of Somerset, King Alfred gathered the fyrd of Wessex and broke the Great Heathen Army in a day-long shield-wall clash.'
              },
              {
                id: 'demo://stamford',
                title: 'Stamford Bridge 1066',
                subtitle: 'Last Viking Invasion',
                author: 'H. Olsson',
                year: '2020',
                numPages: 204,
                coverClass: 'cover-auburn',
                spineClass: 'spine-artdeco',
                emblemIndex: 2,
                excerpt: 'A rapid forced march north caught the Norwegian host unarmored in the autumn warmth along the River Derwent.'
              }
            ]
          },
          {
            id: 'fl-mil-romans',
            name: 'Ancient Romans & Sources',
            tabLabel: 'Combat · Primary Sources',
            books: [
              {
                id: 'demo://cannae',
                title: 'Cannae 216 BC',
                subtitle: 'Double Envelopment',
                author: 'L. Moretti',
                year: '2016',
                numPages: 240,
                coverClass: 'cover-burgundy',
                spineClass: 'spine-classical',
                emblemIndex: 3,
                excerpt: 'A bowed infantry center absorbed Rome’s heaviest push while veteran African columns and heavy cavalry closed the crescent behind it.'
              },
              {
                id: 'demo://alesia',
                title: 'Alesia 52 BC',
                subtitle: 'Siege of Twin Walls',
                author: 'J. Moreau',
                year: '2018',
                numPages: 215,
                coverClass: 'cover-taupe',
                spineClass: 'spine-academic',
                emblemIndex: 0,
                excerpt: 'Encircling both the hilltop fortress and an approaching relief army, Roman engineering turned timber, ditch, and earth into a decisive force multiplier.'
              },
              {
                id: 'demo://herodotus',
                title: 'The Histories',
                subtitle: 'Annotated Source Volume',
                author: 'Herodotus',
                year: '430 BC',
                numPages: 612,
                coverClass: 'cover-forest',
                spineClass: 'spine-victorian',
                emblemIndex: 5,
                excerpt: 'Primary accounts, geographic digressions, and oral traditions preserved from across the fifth-century Mediterranean world.'
              }
            ]
          },
          {
            id: 'fl-mil-early-modern',
            name: 'Franks, Persia & Early Modern',
            tabLabel: 'Early Modern · Reference',
            books: [
              {
                id: 'demo://achaemenid',
                title: 'The Achaemenid Army',
                subtitle: 'Royal Guard & Levies',
                author: 'D. Farrokh',
                year: '2018',
                numPages: 236,
                coverClass: 'cover-navy',
                spineClass: 'spine-label',
                emblemIndex: 4,
                excerpt: 'Stretching from the Aegean to the Indus, the Persian military machine combined elite spear regiments, disciplined cavalry, and vast imperial road networks.'
              },
              {
                id: 'demo://poitiers',
                title: 'Poitiers AD 732',
                subtitle: 'Shield Square on the Ridge',
                author: 'R. Delacroix',
                year: '2016',
                numPages: 194,
                coverClass: 'cover-ochre',
                spineClass: 'spine-artdeco',
                emblemIndex: 2,
                excerpt: 'Positioned on wooded high ground, the Frankish infantry stood firm like a frozen wall against repeated cavalry probes.'
              },
              {
                id: 'demo://waterloo',
                title: 'Waterloo 1815',
                subtitle: 'Mont-Saint-Jean Ridge',
                author: 'A. Clayton',
                year: '2015',
                numPages: 290,
                coverClass: 'cover-auburn',
                spineClass: 'spine-classical',
                emblemIndex: 1,
                excerpt: 'Rain-dampened powder, muddy rye fields, and steadfast hollow squares decided the closing afternoon of the Napoleonic era.'
              }
            ]
          }
        ]
      },
      {
        id: 'cat-personal',
        name: 'Personal',
        description: 'Travel diaries, correspondence, and personal reflections.',
        floors: [
          {
            id: 'fl-per-journals',
            name: 'Journals & Notebooks',
            tabLabel: 'Diaries',
            books: [
              {
                id: 'demo://winter-journal',
                title: 'Winter Journal 2026',
                subtitle: 'Sketches & Marginalia',
                author: 'Personal Archive',
                year: '2026',
                numPages: 192,
                coverClass: 'cover-auburn',
                spineClass: 'spine-classical',
                emblemIndex: 0,
                excerpt: 'Quiet reflections, favorite quotes, and notes gathered through the season.'
              },
              {
                id: 'demo://kyoto-notes',
                title: 'Kyoto Travelogue',
                subtitle: 'Temples, Rain & Cedar',
                author: 'Field Diary',
                year: '2025',
                numPages: 128,
                coverClass: 'cover-forest',
                spineClass: 'spine-minimal',
                emblemIndex: 4,
                excerpt: 'Early morning walks beneath wet maple canopies before the shutters of the tea houses opened.'
              }
            ]
          }
        ]
      },
      {
        id: 'cat-sciences',
        name: 'Sciences',
        description: 'Physics, astronomy, mathematics, and natural history.',
        floors: [
          {
            id: 'fl-sci-physics',
            name: 'Physics & Cosmos',
            tabLabel: 'Physics',
            books: [
              {
                id: 'demo://feynman',
                title: 'The Character of Law',
                subtitle: 'Symmetry & Beauty',
                author: 'Richard Feynman',
                year: '1965',
                numPages: 176,
                coverClass: 'cover-navy',
                spineClass: 'spine-academic',
                emblemIndex: 1,
                excerpt: '“Nature uses only the longest threads to weave her patterns, so that each small piece of her fabric reveals the organization of the entire tapestry.”'
              },
              {
                id: 'demo://cosmos',
                title: 'Cosmos',
                subtitle: 'A Personal Voyage',
                author: 'Carl Sagan',
                year: '1980',
                numPages: 384,
                coverClass: 'cover-burgundy',
                spineClass: 'spine-label',
                emblemIndex: 4,
                excerpt: 'We are a way for the cosmos to know itself.'
              }
            ]
          },
          {
            id: 'fl-sci-nature',
            name: 'Natural History',
            tabLabel: 'Biology & Earth',
            books: [
              {
                id: 'demo://origin',
                title: 'Origin of Species',
                subtitle: 'On Natural Selection',
                author: 'Charles Darwin',
                year: '1859',
                numPages: 502,
                coverClass: 'cover-forest',
                spineClass: 'spine-victorian',
                emblemIndex: 0,
                excerpt: 'From so simple a beginning endless forms most beautiful and most wonderful have been, and are being, evolved.'
              },
              {
                id: 'demo://humboldt',
                title: 'Cosmos & Voyages',
                subtitle: 'Sketch of the Physical World',
                author: 'A. von Humboldt',
                year: '1845',
                numPages: 410,
                coverClass: 'cover-taupe',
                spineClass: 'spine-classical',
                emblemIndex: 5,
                excerpt: 'Everything is interaction and reciprocal life across mountain belts, ocean currents, and living forests.'
              }
            ]
          }
        ]
      }
    ]
  };
};

window.loadRacksData = function loadRacksData() {
  try {
    const raw = localStorage.getItem(window.FOLIO_RACKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.categories) && parsed.categories.length) {
        return parsed;
      }
    }
  } catch (_err) {
    // ignore
  }
  return window.createDefaultRacksData();
};

window.saveRacksData = function saveRacksData(data) {
  try {
    localStorage.setItem(window.FOLIO_RACKS_KEY, JSON.stringify(data));
    return true;
  } catch (_err) {
    return false;
  }
};

window.findDemoBookById = function findDemoBookById(bookId) {
  const data = window.folioRacksState?.data || window.loadRacksData();
  for (const cat of data.categories || []) {
    for (const fl of cat.floors || []) {
      for (const bk of fl.books || []) {
        if (bk.id === bookId) {
          return Object.assign({}, bk, { categoryName: cat.name, floorName: fl.name });
        }
      }
    }
  }
  return null;
};
