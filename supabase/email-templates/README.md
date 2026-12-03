# Modèles d'email Supabase

À coller dans **Authentication → Email Templates** du projet. Supabase ne
lit pas ces fichiers : ils sont ici pour qu'on sache ce qui est en place et
qu'on puisse le remettre après un changement de projet.

| Fichier | Modèle Supabase | Objet à coller |
| --- | --- | --- |
| `magic-link.html` | Magic Link | `Ton code Storybloc : {{ .Token }}` |

## Pourquoi le code, et pas seulement le lien

Le lien magique s'ouvre parfois dans un autre navigateur que celui d'où
part la connexion — sur Android surtout, où l'email ouvre son propre
navigateur. La session se crée alors dans le mauvais navigateur. Un code à
recopier n'a pas ce défaut.

**Le modèle doit contenir `{{ .Token }}` pour que Supabase génère un code.**
Tant qu'il ne le contient pas, l'email ne porte qu'un lien, et l'écran de
saisie du code attend un code qui n'arrivera jamais. C'est pour ça que
l'écran affiche aussi « l'email contient aussi un lien de connexion » : le
lien reste valable dans les deux cas.

Le code dans l'objet, c'est un confort réel sur téléphone — il se lit dans
la notification, sans ouvrir l'email. En contrepartie il s'affiche sur un
écran verrouillé. Retire-le de l'objet si ça te gêne : le corps de l'email
l'affiche de toute façon.

## Réinitialisation du mot de passe

Le modèle **Reset Password** d'origine convient : il contient
`{{ .ConfirmationURL }}`, qui passe par `/auth/callback` et mène à
`/reinitialiser-mot-de-passe`. Rien à changer.
