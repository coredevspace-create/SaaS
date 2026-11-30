import { z } from 'zod';

/**
 * Messages d'erreur de Zod en français. Sans ça, un schéma partagé sans
 * message explicite (ex. shotSpecSchema) affiche « Too small: expected… »
 * dans l'interface. Importé une fois côté serveur (layout) et une fois côté
 * client (ZodLocale), chaque environnement ayant sa propre instance.
 */
z.config(z.locales.fr());
