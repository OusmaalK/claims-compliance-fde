// Partie 2 (FDE) : Serveur MCP exposant les outils métier vers la Partie 3 (données client)
// Tout en appliquant les garde-fous de sécurité (masquage PII) avant retour au LLM.

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { exit } from "node:process";
import dotenv from "dotenv";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { redactPiiObject, redactPiiText } from "./security/pii-redactor.js";

// Résolution des chemins vers la racine du projet et le fichier .env
const PROJECT_ROOT = process.cwd();
dotenv.config({ path: path.resolve(PROJECT_ROOT, ".env"), quiet: true });

// Clé API Gemini chargée depuis .env (disponible pour d'éventuels appels ou scripts côté serveur)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() ?? "";

// ---------------------------------------------------------------------------
// 1. Typage des données métier simulées du client (Partie 3)
// ---------------------------------------------------------------------------
interface PolicyRecord {
  policyId: string;
  holderName: string;
  phone: string;
  email: string;
  iban: string;
  status: "ACTIF" | "SUSPENDU" | "EXPIRE";
  expirationDate: string;
  deductibleEur: number;
}

const POLICIES_PATH = path.join(PROJECT_ROOT, "data", "policies.json");
const RULES_DIR = path.join(PROJECT_ROOT, "data", "rules");

// Charge la liste des contrats depuis le fichier JSON client
function loadPolicies(): PolicyRecord[] {
  const raw = fs.readFileSync(POLICIES_PATH, "utf-8");
  return JSON.parse(raw) as PolicyRecord[];
}

// Charge et concatène l'ensemble des règles de garantie (fichiers .md)
function loadCoverageRules(): string {
  if (!fs.existsSync(RULES_DIR)) {
    return "Aucune règle de garantie disponible.";
  }

  const files = fs
    .readdirSync(RULES_DIR)
    .filter((file: string) => file.endsWith(".md"))
    .sort();

  if (files.length === 0) {
    return "Aucune règle de garantie disponible.";
  }

  return files
    .map((file: string) => {
      const content = fs.readFileSync(path.join(RULES_DIR, file), "utf-8");
      return `--- Source : ${file} ---\n${content}`;
    })
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// 2. Initialisation du serveur MCP
// ---------------------------------------------------------------------------
const server = new McpServer({
  name: "claims-compliance-fde-server",
  version: "1.0.0",
});

// Schéma d'entrée explicite pour l'outil get_policy_status
const getPolicyStatusInput = z.object({
  policyId: z
    .string()
    .trim()
    .min(1, "L'identifiant de police est requis")
    .describe("Identifiant du contrat d'assurance, par exemple POL-2026-101"),
});

// ---------------------------------------------------------------------------
// 3. Outil MCP #1 : Vérifier le statut et la franchise d'un contrat
// ---------------------------------------------------------------------------
server.registerTool(
  "get_policy_status",
  {
    description:
      "Vérifie le statut d'un contrat d'assurance (ACTIF, SUSPENDU, EXPIRE), sa date d'expiration et sa franchise en euros à partir de son identifiant (ex: POL-2026-101). Les données sensibles sont masquées.",
    inputSchema: getPolicyStatusInput.shape,
  },
  async ({ policyId }) => {
    try {
      const policies = loadPolicies();
      const found = policies.find(
        (p) => p.policyId.toUpperCase() === policyId.toUpperCase()
      );

      // Si le contrat n'existe pas, on renvoie une réponse explicite sans inventer
      if (!found) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  found: false,
                  policyId,
                  message: `Aucun contrat trouvé avec l'identifiant ${policyId}.`,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      // Sécurité FDE : on nettoie l'objet (email, téléphone, IBAN) avant de l'exposer au LLM
      const safePolicy = redactPiiObject(found);

      const summary = {
        found: true,
        policyId: safePolicy.policyId,
        holderName: safePolicy.holderName,
        status: safePolicy.status,
        expirationDate: safePolicy.expirationDate,
        deductibleEur: safePolicy.deductibleEur,
        // Données sensibles masquées via le filtre PII
        contact: safePolicy.email,
        phone: safePolicy.phone,
        iban: safePolicy.iban,
      };

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(summary, null, 2),
          },
        ],
      };
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Erreur inconnue lors de la lecture du contrat";
      console.error("[MCP get_policy_status] Erreur :", message);

      return {
        content: [{ type: "text", text: `Erreur technique : ${message}` }],
        isError: true,
      };
    }
  }
);

// Schéma d'entrée explicite pour l'outil search_coverage_rules
const searchCoverageRulesInput = z.object({
  incidentType: z
    .string()
    .trim()
    .min(1, "Le type de sinistre est requis")
    .describe("Type de sinistre ou mot-clé métier, par exemple 'dégât des eaux'"),
});

// ---------------------------------------------------------------------------
// 4. Outil MCP #2 : Rechercher les règles de garantie selon le type de sinistre
// ---------------------------------------------------------------------------
server.registerTool(
  "search_coverage_rules",
  {
    description:
      "Recherche les règles de couverture, plafonds et exclusions dans les conditions générales selon le type de sinistre (ex: dégât des eaux, fuite, inondation).",
    inputSchema: searchCoverageRulesInput.shape,
  },
  async ({ incidentType }) => {
    try {
      const allRules = loadCoverageRules();
      const normalizedQuery = incidentType.toLowerCase();

      // Filtrage simple par sections/blocs contenant le mot-clé (ou normalisé sans accents)
      const simplifiedQuery = normalizedQuery
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

      const sections = allRules.split(/\n\n+/);
      const matchingSections = sections.filter((section) => {
        const simplifiedSection = section
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return (
          simplifiedSection.includes(simplifiedQuery) ||
          simplifiedSection.includes("regles de garantie")
        );
      });

      const rawResult =
        matchingSections.length > 0
          ? matchingSections.join("\n\n")
          : `Aucune règle spécifique trouvée pour "${incidentType}". Voici l'extrait disponible :\n\n${allRules}`;

      // Masquage PII préventif même sur les documents textuels
      const safeRules = redactPiiText(rawResult);

      return {
        content: [
          {
            type: "text",
            text: safeRules,
          },
        ],
      };
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Erreur inconnue lors de la lecture des règles";
      console.error("[MCP search_coverage_rules] Erreur :", message);

      return {
        content: [{ type: "text", text: `Erreur technique : ${message}` }],
        isError: true,
      };
    }
  }
);

// ---------------------------------------------------------------------------
// 5. Démarrage du serveur sur le transport stdio
// ---------------------------------------------------------------------------
async function main() {
  if (!GEMINI_API_KEY) {
    console.error(
      "[MCP] Avertissement : GEMINI_API_KEY n'est pas définie dans .env ou l'environnement."
    );
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Toujours utiliser console.error (jamais console.log) en mode stdio
  console.error("Serveur MCP Claims Compliance FDE démarré (stdio).");
}

main().catch((err: unknown) => {
  console.error("Échec fatal au démarrage du serveur MCP :", err);
  exit(1);
});