# Plan par jalons

Branche par jalon : `milestone/<nom>`, PR vers `dev` à la fin.

1. **M1 `milestone/m1-serveur-app`** : serveur, app GitHub, revue Claude (clé API et abonnement), doc d'installation. IDs : SRV-*, SEC-01, GH-*, REV-*, PRV-01..03, DOC-01.
2. **M2 `milestone/m2-site`** : site de configuration, auth, 2FA, historique, coûts. IDs : WEB-*.
3. **M3 `milestone/m3-fournisseurs`** : Mistral, Gemini, OpenRouter/OpenAI, Ollama/vLLM, tunnels, repli par dépôt. IDs : PRV-04..08, DOC-02.
4. **M4 `milestone/m4-externes`** : dépôts externes par polling, envoi par mail. IDs : EXT-*, MAIL-*.

Fin de jalon : notes de version, vérification depuis un clone propre, PR `dev` → `main` préparée, l'utilisateur fusionne.
