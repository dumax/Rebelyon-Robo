/* DEFANS TÈ — config.js : TOUS les réglages du jeu sont ici. */
(function () {
  'use strict';
  var DT = (window.DT = window.DT || {});

  DT.Config = {
    version: '2.1.0',
    titre: 'DEFANS TÈ: REBELYON ROBO',

    /* --- Déplacement et visée --- */
    joueur: {
      vie: 100, bouclier: 50,
      delaiRegenBouclier: 4, regenBouclier: 9,
      delaiRegenVie: 6, regenVie: 3, regenVieMax: 0.5,   // la vie remonte seule jusqu'à 50 %
      marche: 5, sprint: 7.8, accroupi: 2.6, glissade: 10.5, dureeGlissade: 0.6,
      gravite: 20, saut: 7,
      rayon: 0.42, yeux: 1.66, yeuxAccroupi: 0.98, hauteur: 1.8, hauteurAccroupi: 1.1,
      invincibiliteReprise: 3,
      grenades: 3, grenadesMax: 6, degatsGrenade: 190, rayonGrenade: 7,
      decompte: 3
    },
    visee: {
      souris: 0.0022, tactile: 0.0052, manette: 3.1,     // sensibilités
      aideTactile: 0.022, aideManette: 0.018, aideSouris: 0.004, // élargissement des cibles avec la distance
      aimantation: 2.2,                                  // la visée suit doucement la cible (tactile et manette)
      champ: 60, champSprint: 66
    },

    points: { teteBonus: 40, comboDuree: 5, comboPas: 3, comboMax: 5, tete: 2 },
    pieces: { valeur: 5, tresor: 150, continuerPrix: 250, rayon: 2.6, rayonAimant: 22 },

    /* --- Les 4 mondes : 3 vagues de robots, un boss, puis le trésor --- */
    mondes: [
      { id: 'desert', nom: 'Village du Désert', multVie: 1, vagues: [6, 8, 10], ensemble: 5,
        ciel: ['#3f6699', '#a3aab0', '#f0c48c'], brume: '#d9b48a', brumeLoin: 170, sol: ['#ad8f68', '#947650'],
        bati: ['#c9a876', '#b8965f', '#d6ba8c'], accent: '#ffc857', soleil: '#ffc98c', soleilForce: 3.4, ambiance: 1.0, soleilPos: [-26, 14, -17], particules: 'sable', eclat: 1,
        boss: { nom: 'TITAN VIOLET', couleur: '#5d3a9c', lueur: '#c07bff', vie: 2200 }, tresor: 'plasma', tempo: 100, tonique: 40 },
      { id: 'ville', nom: 'Ville Détruite', multVie: 1.3, vagues: [8, 10, 12], ensemble: 6,
        ciel: ['#1c2a4c', '#4d5a80', '#e8a06c'], brume: '#6f6a7c', brumeLoin: 120, sol: ['#4d4c4e', '#3c3c40'],
        bati: ['#8b857b', '#736d66', '#9a8d7f'], accent: '#6fd3ff', soleil: '#ff9e5c', soleilForce: 2.4, ambiance: 1.5, soleilPos: [22, 11, -22], particules: 'pluie', eclat: 1, mouille: 1,
        boss: { nom: 'GÉNÉRAL ACIER', couleur: '#7d2a27', lueur: '#ff5a3c', vie: 3200 }, tresor: 'titan', tempo: 106, tonique: 43 },
      { id: 'base', nom: 'Base Militaire', multVie: 1.65, vagues: [9, 12, 14], ensemble: 7,
        ciel: ['#416a90', '#9db5bf', '#dcd8bc'], brume: '#a8b3a4', brumeLoin: 140, sol: ['#77766a', '#5d6152'],
        bati: ['#68725a', '#58624e', '#7c8168'], accent: '#a5e887', soleil: '#fff0d0', soleilForce: 2.7, ambiance: 1.0, soleilPos: [-24, 18, -20], particules: 'sable', eclat: 0.8,
        boss: { nom: 'SCORPION SOLAIRE', couleur: '#a56a16', lueur: '#ffd34d', vie: 4400 }, tresor: 'rail', tempo: 114, tonique: 45 },
      { id: 'usine', nom: 'Usine des Robots', multVie: 2.05, vagues: [10, 14, 16], ensemble: 8,
        ciel: ['#151a2a', '#3a3a4c', '#c0693f'], brume: '#4b4248', brumeLoin: 105, sol: ['#4c4d53', '#3a3c43'],
        bati: ['#565a66', '#474a55', '#655c5c'], accent: '#ff7a5c', soleil: '#ffb48a', soleilForce: 2.2, ambiance: 1.7, soleilPos: [20, 12, -22], particules: 'braises', eclat: 1, mouille: 0.55,
        boss: { nom: 'CERVEAU MAÎTRE', couleur: '#262b3c', lueur: '#ff2f5f', vie: 5800 }, tresor: 'soleil', tempo: 122, tonique: 38 }
    ],

    /* --- Armes. cadence = secondes entre deux tirs, zoom = grossissement en visant --- */
    armes: {
      pistolet:{ nom: 'Pistolet', cadence: 0.2, degats: 26, chargeur: 15, recharge: 1.1, disp: 0.012, recul: 0.012, zoom: 1.25, couleur: '#e5e7eb', son: 'pistolet', prix: 0, info: 'Toujours à la ceinture', semi: true },
      fusil:   { nom: "Fusil d'assaut", cadence: 0.1, degats: 21, chargeur: 36, recharge: 1.7, disp: 0.016, recul: 0.0075, zoom: 1.5, couleur: '#ffd27a', son: 'fusil', prix: 0, info: 'Équilibré et fiable' },
      pompe:   { nom: 'Fusil à pompe', cadence: 0.8, degats: 21, plombs: 8, chargeur: 8, recharge: 2, disp: 0.055, recul: 0.04, zoom: 1.2, portee: 26, couleur: '#fdba74', son: 'pompe', prix: 900, info: 'Dévastateur de près' },
      sniper:  { nom: 'Fusil de précision', cadence: 1.05, degats: 150, chargeur: 6, recharge: 2.2, disp: 0.03, recul: 0.045, zoom: 4, lunette: true, perce: true, couleur: '#fde68a', son: 'sniper', prix: 1500, info: 'Lunette, traverse les robots' },
      roquette:{ nom: 'Lance-roquettes', cadence: 1.4, degats: 190, zone: 5.5, vitesse: 38, chargeur: 3, recharge: 2.6, disp: 0.01, recul: 0.05, zoom: 1.4, couleur: '#fb923c', son: 'roquette', prix: 2400, info: 'Explosion de zone' },
      plasma:  { nom: 'Canon Plasma', cadence: 0.12, degats: 34, chargeur: 45, recharge: 1.5, disp: 0.012, recul: 0.006, zoom: 1.6, couleur: '#c084fc', son: 'plasma', tresor: 0, info: 'Arme puissante du monde 1' },
      titan:   { nom: 'Minigun Titan', cadence: 0.055, degats: 20, chargeur: 150, recharge: 2.8, disp: 0.03, recul: 0.004, zoom: 1.2, couleur: '#fca5a5', son: 'fusil', tresor: 1, info: 'Arme puissante du monde 2' },
      rail:    { nom: 'Canon Électrique', cadence: 0.62, degats: 210, chargeur: 10, recharge: 1.9, disp: 0.006, recul: 0.03, zoom: 3, perce: true, couleur: '#67e8f9', son: 'sniper', tresor: 2, info: 'Arme puissante du monde 3' },
      soleil:  { nom: 'Lance-Soleil', cadence: 0.38, degats: 150, zone: 4.5, vitesse: 48, chargeur: 16, recharge: 2, disp: 0.008, recul: 0.02, zoom: 1.5, couleur: '#fcd34d', son: 'roquette', tresor: 3, info: 'Arme puissante du monde 4' }
    },
    armesAuSol: ['pompe', 'sniper', 'roquette'],
    chargeursAuSol: 4,           // une arme ramassée est livrée avec 4 chargeurs
    delaiArmeAuSol: 30,          // une nouvelle arme apparaît après 30 s

    /* --- Soldats (boutique) --- */
    soldats: {
      lourd:   { nom: 'Zam Lou', prix: 0, info: 'Assaut lourd : +15 % de dégâts', tenue: '#7d7f62', gilet: '#4c4e3c', peau: '#7a4f35', lueur: '#6fd3ff', degats: 1.15 },
      snaype:  { nom: 'Snaypè', prix: 1200, info: 'Tir à la tête ×3 au lieu de ×2', tenue: '#b39a6c', gilet: '#6d5b3b', peau: '#8d5c3e', lueur: '#fde047', tete: 3 },
      medsen:  { nom: 'Medsen', prix: 1800, info: 'Récupère 2 points de vie par seconde', tenue: '#66785b', gilet: '#3d4a38', peau: '#5e3b28', lueur: '#4ade80', soin: 2 }
    },

    /* --- Améliorations (boutique) : 5 niveaux --- */
    ameliorations: {
      vie:      { nom: 'Blindage', info: '+12 points de vie', pas: 12, prix: [200, 450, 900, 1600, 2600] },
      bouclier: { nom: 'Gilet pare-balles', info: '+10 de protection', pas: 10, prix: [200, 450, 900, 1600, 2600] },
      degats:   { nom: 'Munitions', info: '+8 % de dégâts', pas: 0.08, prix: [250, 550, 1100, 1900, 3000] },
      bonus:    { nom: 'Équipement', info: '+15 % de durée des bonus', pas: 0.15, prix: [150, 350, 750, 1300, 2200] }
    },

    /* --- Bonus à ramasser --- */
    chanceBonus: 0.24, dureeObjet: 25,
    bonus: {
      soin:    { nom: 'Trousse de soins', gain: 40, couleur: '#4ade80' },
      bouclier:{ nom: 'Gilet réparé', couleur: '#6fd3ff' },
      grenade: { nom: 'Grenades +2', couleur: '#a3e635' },
      turbo:   { nom: 'Tir turbo', duree: 10, couleur: '#fb923c' },
      aimant:  { nom: 'Aimant à dollars', duree: 14, couleur: '#f472b6' },
      double:  { nom: 'Dollars ×2', duree: 18, couleur: '#fde047' },
      escouade:{ nom: 'Escouade en renfort', duree: 18, couleur: '#e2e8f0' }
    },

    /* --- Robots. corps : sphères touchables [hauteur, avant, rayon, critique] --- */
    robots: {
      araignee:  { vie: 45,  vitesse: 5.4, points: 45,  pieces: 1, melee: 13, attaque: 1.0, rayon: 0.6, corps: [[0.6, 0.5, 0.2, 1], [0.62, 0, 0.55, 0]] },
      humanoide: { vie: 85,  vitesse: 3.1, points: 75,  pieces: 2, degats: 8, tir: 1.9, rafale: 3, portee: 24, garde: 8, rayon: 0.45, canon: 1.26, corps: [[1.84, 0, 0.21, 1], [1.38, 0, 0.36, 0], [0.95, 0, 0.3, 0], [0.45, 0, 0.3, 0]] },
      drone:     { vie: 60,  vitesse: 4.2, points: 90,  pieces: 2, degats: 7, tir: 1.7, rafale: 2, portee: 26, garde: 9, rayon: 0.6, vol: 5, canon: 0, corps: [[0, 0.36, 0.2, 1], [0, 0, 0.62, 0]] },
      lourd:     { vie: 300, vitesse: 1.9, points: 180, pieces: 4, degats: 17, tir: 2.6, rafale: 2, portee: 30, garde: 10, rayon: 0.95, canon: 1.5, corps: [[2.0, 0.34, 0.24, 1], [2.05, 0, 0.72, 0], [1.35, 0, 0.55, 0], [0.6, 0, 0.5, 0]] }
    },
    tirs: { vitesse: 21, vitesseBoss: 25, imprecision: 0.05 },
    boss: { arrivee: 2.4, zone: 7.5, vitesse: 1.7, pause: 1.5, degatsTir: 11, degatsOnde: 22, degatsMissile: 26, rayonMissile: 2.8, corps: [[4.25, 0.75, 0.42, 1], [5.4, 0.2, 0.5, 1], [4.3, 0, 1.35, 0], [3, 0, 0.9, 0], [1.3, 0, 1.1, 0]] },
    allies: { nombre: 2, degats: 9, cadence: 0.16, portee: 30, precision: 0.45 },
    char: { cadence: 11, degats: 120, rayon: 4 },
    baril: { vie: 30, degats: 150, rayon: 6 },

    /* --- Missions : 3 actives à la fois --- */
    missions: [
      { id: 'm1', texte: 'Détruire 15 robots', stat: 'robots', but: 15, prix: 100 },
      { id: 'm2', texte: 'Réussir 10 tirs critiques', stat: 'tetes', but: 10, prix: 120 },
      { id: 'm3', texte: 'Ramasser 150 dollars', stat: 'pieces', but: 150, prix: 100 },
      { id: 'm4', texte: 'Ramasser 5 armes', stat: 'armes', but: 5, prix: 150 },
      { id: 'm5', texte: 'Vaincre un boss', stat: 'boss', but: 1, prix: 250 },
      { id: 'm6', texte: 'Parcourir 1 500 mètres', stat: 'metres', but: 1500, prix: 180 },
      { id: 'm7', texte: 'Lancer 8 grenades', stat: 'grenades', but: 8, prix: 180 },
      { id: 'm8', texte: 'Détruire 80 robots', stat: 'robots', but: 80, prix: 300 },
      { id: 'm9', texte: 'Réussir 60 tirs critiques', stat: 'tetes', but: 60, prix: 350 },
      { id: 'm10', texte: 'Vaincre 4 boss', stat: 'boss', but: 4, prix: 600 },
      { id: 'm11', texte: 'Ramasser 1 000 dollars', stat: 'pieces', but: 1000, prix: 400 },
      { id: 'm12', texte: 'Parcourir 8 000 mètres', stat: 'metres', but: 8000, prix: 500 }
    ],

    /* --- Publicités (Android seulement ; identifiants dans android/admob.properties) --- */
    pubs: { partiesEntrePleinEcran: 3, ecartMinSecondes: 90, piecesVideo: 100 },

    /* --- Rendu --- */
    rendu: { dprMax: 2, dprMin: 0.6, ombres: 2048, ipsCible: 50 },
    sauvegardeAuto: 5            // secondes entre deux versements automatiques pendant la partie
  };
})();
