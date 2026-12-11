# Note d'Architecture & Intégration — Claims Compliance FDE

## 1. Découplage entre l'agent IA et le système d'information client
L'intégration repose sur le protocole **MCP (Model Context Protocol)** via transport `stdio` (`claims-compliance-fde-server`) afin d'isoler le modèle de fondation des sources de données internes :
- **Transport `stdio` strict :** le canal `stdout` est exclusivement réservé aux trames JSON-RPC MCP ; toute journalisation technique transite par `stderr` (`console.error`).
- **Contrat d'outils typé :** les entrées (`policyId`, `incidentType`) sont validées avant exécution, et les sorties sont normalisées (`{ found: boolean, ... }`) pour empêcher toute extrapolation du LLM.

## 2. Architecture cible pour la bascule PostgreSQL (Lecture seule)
Lors du passage de la simulation (`data/policies.json`) à l'infrastructure client :
- **Principe de moindre privilège :** connexion via un rôle PostgreSQL dédié disposant uniquement du droit `SELECT` sur la vue `v_active_policies` (aucun droit `INSERT`, `UPDATE`, `DELETE` ou `DDL`).
- **Protection contre l'injection SQL :** utilisation exclusive de requêtes paramétrées (`SELECT policy_id, status, expiry_date, deductible_eur, phone, email, iban FROM v_active_policies WHERE LOWER(policy_id) = LOWER($1)`).
- **Filtrage PII périmétrique :** la fonction `redactPiiObject()` s'exécute systématiquement dans la couche MCP avant sérialisation vers le modèle, garantissant qu'aucune donnée brute ne quitte le périmètre applicatif.

## 3. Remontée d'enseignements vers le produit cœur (Boucle FDE)
- Standardiser le middleware de masquage PII au niveau du SDK MCP afin d'éviter sa réécriture sur chaque déploiement client.
- Fournir un adaptateur natif de bascule `JSON / PostgreSQL Read-Only` pour accélérer la phase de maquettage chez les nouveaux clients.
