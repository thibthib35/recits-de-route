# Récits de route

Application web installable : une voix raconte les lieux que l'on traverse.

- `npm start` puis http://localhost:8080 ; `npm test` pour les tests. Aucune dépendance à installer.
- Le GPS exige HTTPS hors de localhost. Tout hébergement statique convient (GitHub Pages, Netlify…).
- `core.js` : choix du lieu et écriture du récit. `streets.js` : petites phrases sur les noms de rues (liste `NAMES`, facile à enrichir). `nav.js` : guidage vocal. `app.js` : carte, GPS, voix, itinéraire.

Adresses : Photon (komoot). Itinéraires vélo et à pied : FOSSGIS.
Rues : OpenStreetMap via Overpass (ODbL), origine des noms via Wikidata.
Services : textes de Wikipédia (CC BY-SA), carte OpenStreetMap, itinéraires du serveur de démonstration OSRM.
Les serveurs publics OSM et OSRM conviennent à un usage personnel, pas à une diffusion large.
