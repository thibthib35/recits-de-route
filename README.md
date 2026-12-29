# Aventuroad

*L’ode aux routes et à leurs histoires*

Application web installable : une voix raconte les lieux que l'on traverse.

- `npm start` puis http://localhost:8080 ; `npm test` pour les tests. Aucune dépendance à installer.
- Le GPS exige HTTPS hors de localhost. Tout hébergement statique convient (GitHub Pages, Netlify…).
- `core.js` : choix du lieu et écriture du récit. `streets.js` : petites phrases sur les noms de rues (liste `NAMES`, facile à enrichir), `noms.js` : une phrase par personne souvent honorée sur les plaques, tirée de son article. `nav.js` : guidage vocal. `quiz.js` : questions. `collection.js` : tampons. `app.js` : carte, GPS, voix, itinéraire.

Adresses : Photon (komoot). Itinéraires vélo et à pied : FOSSGIS.
Rues : OpenStreetMap via Overpass (ODbL), origine des noms via Wikidata.
Services : textes de Wikipédia (CC BY-SA), carte OpenStreetMap, itinéraires du serveur de démonstration OSRM.
Les serveurs publics OSM et OSRM conviennent à un usage personnel, pas à une diffusion large.

## Voix Siwis et Pierre (`voice/`)
Synthèse vocale calculée sur le téléphone. Modèle Piper `fr_FR-siwis-medium` (corpus SIWIS, CC BY 4.0), poids réduits en 16 bits.
Modèle Piper `fr_FR-upmc-medium`, voix `pierre` (corpus UPMC de MaryTTS, https://github.com/marytts/upmc-pierre-data, CC BY-SA 4.0), voix fixée et poids réduits en 16 bits ; `pierre.onnx` reste sous cette licence.
Une voix raconte, l'autre donne les directions (réglage « La route »). Elles se parlent parfois : répliques dans `duo.js`, réglage « Entre elles ».
Mode silencieux, à pied seulement : le récit s'affiche en entier, un signal prévient (vibration sur Android, écran ou petit son sur iPhone, où Safari n'a pas d'API de vibration).
Moteurs : onnxruntime-web (MIT), piper-phonemize avec eSpeak NG (GPL-3.0 ou ultérieure, https://github.com/espeak-ng/espeak-ng), données limitées au français et à l'anglais.

## Les histoires insolites

Par défaut, l'application ne raconte que ce qui sort du commun, et se tait le reste du temps. Elle puise d'abord dans `data/gems.json`, une sélection d'histoires triées à la main (France, avec une couverture renforcée en Bretagne et sur l'axe Saint-Malo – Nantes – Limoges – Toulouse), puis lit les articles Wikipédia proches avec un filtre sévère. Le réglage « Histoires » permet de revenir à tous les lieux.

Les histoires sont tirées de Wikipédia (articles des communes et rubrique « Le saviez-vous ? »), licence CC BY-SA.
