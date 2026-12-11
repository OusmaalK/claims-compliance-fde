# Product Feedback — Assistant de Conformité des Sinistres (MCP + Promptfoo)

## 1. Contexte et périmètre
Ce document synthétise les retours techniques et métier issus de la validation du mini-projet FDE :
- **Sources simulées :** `data/policies.json` et `data/rules/degat_des_eaux.md`
- **Serveur MCP :** `claims-compliance-fde-server` (`src/mcp-server.ts`) exposant `get_policy_status` et `search_coverage_rules`
- **Évaluations automatisées :** `evals/promptfooconfig.yaml` exécuté avec `promptfoo` et un modèle Gemini (`google:gemini-3.5-flash-lite`)

---

## 2. Constats techniques et améliorations produit

### A. Faux positifs sur le masquage PII (expression régulière téléphone)
- **Constat :** Lors des tests dans MCP Inspector sur `POL-2026-101`, une règle de détection/masquage trop large pour les numéros de téléphone a également remplacé des séquences numériques ou de dates, altérant par exemple `POL-2026-101` ou `2027-06-30`.
- **Impact :** Dégradation de la lisibilité des identifiants de contrat et des dates d'échéance, pouvant gêner la vérification d'éligibilité.
- **Action recommandée :** Affiner les motifs de masquage PII afin de cibler spécifiquement les formats de téléphone, d'email et d'IBAN (par exemple en exigeant un préfixe international `+` ou une structure de numéro dédiée) et ajouter un test unitaire vérifiant que `policyId` et `expirationDate` restent intacts.

### B. Couverture des scénarios d'évaluation (`evals/promptfooconfig.yaml`)
- **Constat :** Les 4 scénarios initiaux (`POL-2026-101` actif, `POL-2026-102` suspendu, `POL-9999-999` inexistant, et demande de PII) valident avec succès le déclenchement de `get_policy_status` et l'absence de fuite de données sensibles.
- **Action recommandée :** Enrichir la suite de tests avec :
  - un cas exerçant explicitement `search_coverage_rules` (ex. plafonds, franchises ou exclusions du dégât des eaux) ;
  - un cas sur un contrat `EXPIRE` ;
  - un scénario multi-tours (ou un test d'intégration avec boucle d'exécution d'outils) évaluant la synthèse finale en langage naturel après lecture des résultats MCP.

### C. Résilience aux limites de débit et pics de charge (`503` / quotas)
- **Constat :** L'exécution concurrente de plusieurs requêtes sur un modèle très sollicité ou sur un quota gratuit peut provoquer des erreurs temporaires (`503 UNAVAILABLE`) ou des limitations de débit.
- **Action recommandée :** Conserver `maxConcurrency: 1` dans `evals/promptfooconfig.yaml` pour les exécutions de validation et prévoir un repli de modèle configurable si un provider est momentanément indisponible.

---

## 3. Préparation au passage en environnement réel (ex. PostgreSQL)
- **Source de vérité :** Remplacer la lecture locale de `data/policies.json` par une requête SQL paramétrée (`$1`) sur la table de contrats du client (ex. `policies`), en adaptant le mapping des colonnes (`policy_id`, `holder_name`, `phone`, `email`, `iban`, `status`, `expiration_date`, `deductible_eur`).
- **Moindre privilège :** Utiliser un compte de base de données strictement en lecture seule (`SELECT` uniquement) et ne jamais stocker de secrets (`DATABASE_URL`, clés API) dans le code source ou le dépôt Git.
- **Maintien du masquage PII dans le pont MCP :** Conserver la redaction des données personnelles au niveau du serveur MCP avant retour au LLM, et tester en priorité sur un environnement de recette/staging ou des jeux de données anonymisés.