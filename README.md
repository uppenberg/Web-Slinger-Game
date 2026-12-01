# Näthjälten

## Starta och installera

Öppna projektmappen i Visual Studio Code, högerklicka på `index.html` och välj **Open with Live Server**. Låt Live Server köras medan du spelar. Att öppna HTML-filen direkt med `file://` fungerar inte säkert och aktiverar inte offline-installationen.

För att installera webbappen, låt sidan laddas färdigt och använd webbläsarens installationsknapp eller meny. På surfplatta behöver spelet vara tillgängligt via HTTPS för offline-installation; localhost på datorn är inte surfplattans localhost.

Efter första laddningen ska spelet och Three.js finnas i offline-cache. När servern stängts kan den installerade appen eller samma URL öppnas offline. Den medföljande Piper-rösten hämtas också till en separat offline-cache. Låt sidan vara öppen tills filerna har laddats färdigt. Spela en gång online eller via servern efter ändringar så att den nya versionen kan installeras.

## Röster

Alla uppläsningar använder nu Piper med den svenska rösten `sv_SE-lisa-medium`, även spelarnamn och dynamiska uppdrag. Tryck på **Prova rösten** i startmenyn för att höra ”Följ pilen! Se upp! Gobby har dykt upp!”. Namnet Green Goblin visas fortfarande i spelet men läses som Gobby.

Röstmodellen och motorn ligger lokalt i `vendor/piper/` (cirka 102 MB tillsammans) och cachas för offlinebruk. Första laddningen kan ta en stund. Talsyntesen körs i en bakgrundstråd; upprepade repliker återanvänder ljud som skapats under sessionen. Om Piper inte kan starta visas det i startmenyn och webbläsarens svenska röst används som reserv. De gamla MP3-filerna används inte längre för uppläsningen.

Se [källor och licenser](vendor/piper/README.md). För att återställa motor- och modellfilerna: `python tools/download_piper.py`.

## 3D-modeller

Kattmodellen `models/cat.glb` är **Cat Grooming (Grey Tabby)** från [3D Assets](https://3dassets.dev/assets/companion-animals-and-pet-home-cat-grooming-grey-tabby-ed3a72c5), CC0 1.0. Den lagras lokalt och cachas för offline-användning. GLTFLoader och BufferGeometryUtils kommer från Three.js 0.160.1.

Hjältemodellen `models/spiderman.glb` är [Spiderman](https://sketchfab.com/3d-models/spiderman-b0e695e8483f46f88943173a70be9709) av nitwit.friends, licensierad under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Spelet använder modellens inbyggda animationer för bland annat vila, löpning och svingning.

Den valbara modellen `models/hatch_spidey_2.glb` är [Hatch Spidey 2](https://sketchfab.com/3d-models/hatch-spidey-2-8b603f1f18704192bdba83f65ac4cde5) av spider-blood, licensierad under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Spelet använder dess egna hopp- och svinganimationer samt återanvänder rotationsspår för vila och löpning från den andra modellen.

Rhino-modellen `models/rhino.glb` är [Rhino - Marvel Strike Force](https://sketchfab.com/3d-models/rhino-marvel-strike-force-c823f16878684b3eb72ce94d96cfcab0) av Kabiidev, licensierad under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rhino-klippen anv?nds f?r ankomst, tr?ffreaktion, vila, r?relse och attack.

Venom-modellen är [Fortnite Venom Extreme](https://sketchfab.com/3d-models/fortnite-venom-extreme-e75bdab0dafb4586b87b85f9a499a1a5) av 20062020year, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Shocker-modellen är [Shocker - Marvel Strike Force](https://sketchfab.com/3d-models/shocker-marvel-strike-force-e0c6d65d0261496d9789e5ddb5baa5d8) av Kabiidev, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Egna animationsspår respektive anpassade rotationsspår används där de finns. Venom saknar egna klipp och ?teranv?nder Rhinos animationer, retargetade till Venoms skelett.

Doctor Octopus använder den tillagda modellen `models/doctor-octopus-1994-tas.glb` och dess inbyggda vilo-, gång- och tentakelattackanimationer. Modellen tillhandahålls i projektet av användaren.

Lizard och Scorpion använder de tillagda 1994 TAS-modellerna med egna rörelse- och attackanimationer. Green Goblin använder sin nya modell, flyger mellan husen ungefär i höjd med de lägre husen; han kan fångas med nätskott. Modellerna tillhandahålls i projektet av användaren.

Varje boss har egna repliker när den dyker upp och när den fångas. Shocker v?xlar mellan tv? viloklipp och spelar sin specialattack eller hela ultimate-sekvensen.


## Utveckling

Installera utvecklingsverktygen en gång med `npm install`. Formatera sedan projektfiler med `npm run format` och kontrollera JavaScript med `npm run lint`.
