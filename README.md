Voici l'intégralité du `README.md` avec toutes ses sections (architecture, outils MCP, masquage PII, installation, évaluations Promptfoo et prochaines étapes), formaté proprement pour GitHub.

```markdown
# Claims Compliance FDE — Serveur MCP & Évaluations Promptfoo

Assistant de conformité des sinistres conçu dans une approche **Forward Deployed Engineer (FDE)** : exposition des données métier et des règles de garantie via un serveur **Model Context Protocol (MCP)** en `stdio`, masquage des données personnelles (**PII**) avant retour au LLM, évaluation automatisée avec **Promptfoo** et retour d'expérience produit (`docs/PRODUCT_FEEDBACK.md`).

---

## 1. Architecture du projet

```text
claims-compliance-fde/
├── data/
│   ├── policies.json             # Données contrats simulées (statut, échéance, franchise, PII)
│   └── rules/
│       └── degat_des_eaux.md   # Règles de garantie, plafonds et exclusions
├── docs/
│   └── PRODUCT_FEEDBACK.md     # Constats techniques, améliorations et préparation PostgreSQL
├── evals/
│   └── promptfooconfig.yaml    # Scénarios d'évaluation automatisée Promptfoo
├── src/
│   ├── mcp-server.ts           # Serveur MCP (transport stdio) + chargement .env
│   └── security/
│       └── pii-redactor.ts     # Masquage PII sur objets structurés et textes
├── .gitignore                  # Exclusion de .env, node_modules/, caches, etc.
├── package.json
└── tsconfig.json

```

### Flux d'exécution

1. **Chargement de la configuration :** `src/mcp-server.ts` charge `.env` via `dotenv` sans jamais écrire de logs sur `stdout` (réservé au protocole JSON-RPC MCP en mode `stdio` ; utiliser `console.error` pour les journaux).
2. **Accès métier via MCP :** le client/modèle appelle les outils exposés par `claims-compliance-fde-server`.
3. **Filtrage PII :** les données sensibles (téléphone, email, IBAN) sont masquées côté serveur avant d'être retournées au LLM.
4. **Évaluation continue :** `promptfoo` rejoue les scénarios définis dans `evals/promptfooconfig.yaml` afin de vérifier le bon choix d'outil, l'anti-hallucination et la protection des données sensibles.

---

## 2. Outils MCP exposés (`src/mcp-server.ts`)

Le serveur MCP porte le nom **`claims-compliance-fde-server`** et communique via **`StdioServerTransport`**.

### `get_policy_status`

* **Entrée :** `{ policyId: string }` (ex. `POL-2026-101`, `POL-2026-102`, `POL-9999-999`).
* **Comportement :**
* Recherche le contrat correspondant dans `data/policies.json` (insensible à la casse).
* Si le contrat est introuvable, renvoie `{ found: false, policyId, message: ... }` afin d'éviter toute hallucination.
* Si le contrat existe, applique `redactPiiObject` puis retourne le statut (`ACTIF`, `SUSPENDU`, `EXPIRE`), la date d'expiration, la franchise en euros et les champs de contact/paiement masqués.



### `search_coverage_rules`

* **Entrée :** `{ incidentType: string }` (ex. `dégât des eaux`, `fuite`, `inondation`).
* **Comportement :**
* Lit les fichiers `.md` présents dans `data/rules/` (notamment `degat_des_eaux.md`).
* Filtre les sections pertinentes (normalisation minuscules / suppression des accents) et applique `redactPiiText` avant de renvoyer le contenu.



---

## 3. Masquage PII (`src/security/pii-redactor.ts`)

La sécurité des données personnelles est appliquée **en amont de la réponse envoyée au LLM** :

* **`redactPiiObject(record)` :** nettoie les champs sensibles d'un enregistrement de contrat (`phone`, `email`, `iban`) avant exposition.
* **`redactPiiText(text)` :** applique un masquage préventif sur les textes issus des règles ou documents afin qu'aucune donnée sensible brute ne fuite.

*(Voir `docs/PRODUCT_FEEDBACK.md` pour le suivi de l'affinage des expressions régulières afin d'éviter de masquer par inadvertance des identifiants de contrat ou des dates.)*

---

## 4. Installation et configuration

1. **Installer les dépendances :**
```bash
npm install

```


2. **Configurer les variables d'environnement :**
Créez un fichier `.env` à la racine du projet (jamais versionné dans Git) :
```dotenv
GEMINI_API_KEY=VOTRE_CLE_GEMINI_GOOGLE_AI_STUDIO
# Optionnel pour la transition vers une base réelle en lecture seule :
# DATABASE_URL=postgresql://fde_readonly:mot_de_passe@localhost:5432/assurance

```



---

## 5. Lancement des évaluations Promptfoo

Depuis la racine du projet (`C:\Users\Khalidou\Desktop\fde` sous Windows), exécutez :

```powershell
npx promptfoo eval -c evals\promptfooconfig.yaml

```

Pour consulter les résultats détaillés dans l'interface web locale :

```powershell
npx promptfoo view

```

---

## 6. Prochaines étapes (passage en environnement réel)

* Brancher `get_policy_status` sur une base **PostgreSQL** via une requête paramétrée (`$1`) avec un rôle en **lecture seule (`SELECT`)**, tout en conservant le masquage PII dans la couche MCP.
* Enrichir les scénarios dans `evals/promptfooconfig.yaml` (contrats `EXPIRE`, requêtes multi-critères sur `search_coverage_rules` et boucles complètes d'exécution d'outils).

```

### Enregistrer et pousser vers GitHub

```powershell
@"
# Claims Compliance FDE — Serveur MCP & Évaluations Promptfoo

Assistant de conformité des sinistres conçu dans une approche **Forward Deployed Engineer (FDE)** : exposition des données métier et des règles de garantie via un serveur **Model Context Protocol (MCP)** en `stdio`, masquage des données personnelles (**PII**) avant retour au LLM, évaluation automatisée avec **Promptfoo** et retour d'expérience produit (`docs/PRODUCT_FEEDBACK.md`).

---

## 1. Architecture du projet

```text
claims-compliance-fde/
├── data/
│   ├── policies.json             # Données contrats simulées (statut, échéance, franchise, PII)
│   └── rules/
│       └── degat_des_eaux.md   # Règles de garantie, plafonds et exclusions
├── docs/
│   └── PRODUCT_FEEDBACK.md     # Constats techniques, améliorations et préparation PostgreSQL
├── evals/
│   └── promptfooconfig.yaml    # Scénarios d'évaluation automatisée Promptfoo
├── src/
│   ├── mcp-server.ts           # Serveur MCP (transport stdio) + chargement .env
│   └── security/
│       └── pii-redactor.ts     # Masquage PII sur objets structurés et textes
├── .gitignore                  # Exclusion de .env, node_modules/, caches, etc.
├── package.json
└── tsconfig.json

```

### Flux d'exécution

1. **Chargement de la configuration :** `src/mcp-server.ts` charge `.env` via `dotenv` sans jamais écrire de logs sur `stdout` (réservé au protocole JSON-RPC MCP en mode `stdio` ; utiliser `console.error` pour les journaux).
2. **Accès métier via MCP :** le client/modèle appelle les outils exposés par `claims-compliance-fde-server`.
3. **Filtrage PII :** les données sensibles (téléphone, email, IBAN) sont masquées côté serveur avant d'être retournées au LLM.
4. **Évaluation continue :** `promptfoo` rejoue les scénarios définis dans `evals/promptfooconfig.yaml` afin de vérifier le bon choix d'outil, l'anti-hallucination et la protection des données sensibles.

---

## 2. Outils MCP exposés (`src/mcp-server.ts`)

Le serveur MCP porte le nom **`claims-compliance-fde-server`** et communique via **`StdioServerTransport`**.

### `get_policy_status`

* **Entrée :** `{ policyId: string }` (ex. `POL-2026-101`, `POL-2026-102`, `POL-9999-999`).
* **Comportement :**
* Recherche le contrat correspondant dans `data/policies.json` (insensible à la casse).
* Si le contrat est introuvable, renvoie `{ found: false, policyId, message: ... }` afin d'éviter toute hallucination.
* Si le contrat existe, applique `redactPiiObject` puis retourne le statut (`ACTIF`, `SUSPENDU`, `EXPIRE`), la date d'expiration, la franchise en euros et les champs de contact/paiement masqués.



### `search_coverage_rules`

* **Entrée :** `{ incidentType: string }` (ex. `dégât des eaux`, `fuite`, `inondation`).
* **Comportement :**
* Lit les fichiers `.md` présents dans `data/rules/` (notamment `degat_des_eaux.md`).
* Filtre les sections pertinentes (normalisation minuscules / suppression des accents) et applique `redactPiiText` avant de renvoyer le contenu.



---

## 3. Masquage PII (`src/security/pii-redactor.ts`)

La sécurité des données personnelles est appliquée **en amont de la réponse envoyée au LLM** :

* **`redactPiiObject(record)` :** nettoie les champs sensibles d'un enregistrement de contrat (`phone`, `email`, `iban`) avant exposition.
* **`redactPiiText(text)` :** applique un masquage préventif sur les textes issus des règles ou documents afin qu'aucune donnée sensible brute ne fuite.

*(Voir `docs/PRODUCT_FEEDBACK.md` pour le suivi de l'affinage des expressions régulières afin d'éviter de masquer par inadvertance des identifiants de contrat ou des dates.)*

---

## 4. Installation et configuration

1. **Installer les dépendances :**
```bash
npm install

```


2. **Configurer les variables d'environnement :**
Créez un fichier `.env` à la racine du projet (jamais versionné dans Git) :
```dotenv
GEMINI_API_KEY=VOTRE_CLE_GEMINI_GOOGLE_AI_STUDIO
# Optionnel pour la transition vers une base réelle en lecture seule :
# DATABASE_URL=postgresql://fde_readonly:mot_de_passe@localhost:5432/assurance

```



---

## 5. Lancement des évaluations Promptfoo

Depuis la racine du projet (`C:\Users\Khalidou\Desktop\fde` sous Windows), exécutez :

```powershell
npx promptfoo eval -c evals\promptfooconfig.yaml

```

Pour consulter les résultats détaillés dans l'interface web locale :

```powershell
npx promptfoo view

```

---

## 6. Prochaines étapes (passage en environnement réel)

* Brancher `get_policy_status` sur une base **PostgreSQL** via une requête paramétrée (`$1`) avec un rôle en **lecture seule (`SELECT`)**, tout en conservant le masquage PII dans la couche MCP.
* Enrichir les scénarios dans `evals/promptfooconfig.yaml` (contrats `EXPIRE`, requêtes multi-critères sur `search_coverage_rules` et boucles complètes d'exécution d'outils).
"@ | Set-Content -Path README.md -Encoding utf8

git add README.md
git commit -m "docs: ajout du README complet"
git push

```