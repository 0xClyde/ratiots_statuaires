# 🏛️ Extraction Ratios Statutaires

Application web Next.js pour l'extraction automatique des ratios statutaires des émetteurs français en portefeuille.

## 🎯 Fonctionnalités

- ✅ Recherche d'émetteurs par nom ou SIREN via l'API Pappers
- ✅ Extraction automatique des données clés (capital social, droits de vote, seuils)
- ✅ Sauvegarde des résultats dans Supabase
- ✅ Historique des extractions
- ✅ Export Excel pour l'équipe Middle Office

## 🚀 Installation

```bash
# Installer les dépendances
npm install

# Lancer en développement
npm run dev

# Build pour production
npm run build
npm start
```

## 🔧 Configuration

Créer un fichier `.env.local` avec les variables suivantes :

```env
PAPPERS_API_KEY=your_pappers_api_key
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## 📊 Base de données Supabase

Exécuter le script SQL fourni dans la documentation pour créer les tables `emetteurs` et `extractions`.

## 🏗️ Architecture

```
ratios-statutaires/
├── app/                    # Next.js App Router
│   ├── api/               # API Routes
│   │   ├── search/        # Recherche émetteurs
│   │   ├── extract/       # Extraction ratios
│   │   └── export/        # Export Excel
│   ├── layout.tsx         # Layout principal
│   ├── page.tsx           # Page d'accueil
│   └── globals.css        # Styles globaux
├── components/            # Composants React
│   ├── SearchBar.tsx
│   ├── EmetteurCard.tsx
│   ├── ExtractionResult.tsx
│   └── ExportButton.tsx
├── lib/                   # Logique métier
│   ├── pappers.ts         # Client API Pappers
│   ├── supabase.ts        # Client Supabase
│   ├── extraction.ts      # Extraction des ratios
│   └── excel.ts           # Génération Excel
└── types/                 # Types TypeScript
    └── index.ts
```

## 📝 Utilisation

1. **Rechercher un émetteur** : Entrez le nom ou le SIREN de l'entreprise
2. **Sélectionner le résultat** : Cliquez sur l'entreprise souhaitée
3. **Consulter les données** : Les ratios sont extraits automatiquement
4. **Exporter** : Téléchargez les données au format Excel

## 🔐 Sécurité

- Les credentials Supabase sont publics (clés anon) - Activez RLS en production
- L'API Pappers utilise une clé privée - Ne jamais exposer côté client

## 📦 Déploiement Vercel

1. Push le code sur GitHub
2. Connectez le repo à Vercel
3. Ajoutez les variables d'environnement
4. Déployez !

## 👥 Auteur

La Française - Middle Office Team

## 📄 Licence

Propriétaire - La Française
