/* ============================================================
   CARTES PROJET
   ============================================================
   Deux comportements :

   1. la bascule image → vidéo au survol ;
   2. le filtre par technologie.

   Les deux sont du confort. Sans JavaScript, les cartes
   affichent leur image, tous les projets sont visibles, et
   chaque titre reste un lien vers sa fiche.
   ============================================================ */

(function () {
    'use strict';

    var mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Un appareil tactile n'a pas de survol : y déclencher la
       vidéo reviendrait à télécharger sept fichiers que personne
       n'a demandés. On s'en tient à l'image. */
    var auSurvol = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* ========================================================
       1. IMAGE → VIDÉO
       ========================================================
       La vidéo porte `preload="none"` et n'a pas de `src` : tant
       qu'on n'a pas survolé la carte, rien n'est téléchargé.

       La source est écrite dans des attributs `data-src` sur les
       <source>, et recopiée dans `src` au premier survol. C'est
       la seule façon fiable d'empêcher un navigateur de
       précharger : un <source src> est lu dès l'analyse du
       document, même avec preload="none" sur certains
       navigateurs.

       La boîte du média a un `aspect-ratio` fixe en CSS et la
       vidéo est en position absolue par-dessus l'image : la
       bascule ne peut pas déplacer un pixel de la page. */
    function preparerLesVideos() {
        if (mouvementReduit || !auSurvol) { return; }

        document.querySelectorAll('.carte-media[data-video]').forEach(function (media) {
            var video = media.querySelector('video');
            if (!video) { return; }

            var chargee = false;
            var indisponible = false;
            var survolee = false;

            /* Tant que le fichier n'existe pas, la carte doit se
               comporter exactement comme une carte sans vidéo :
               l'image reste, et rien ne clignote. On n'affiche donc
               la vidéo qu'une fois qu'elle est réellement lisible,
               et on abandonne définitivement si le chargement
               échoue.

               C'est ce qui permet de livrer le code avant les
               fichiers : le jour où Hugo dépose un .mp4 au bon
               endroit, la bascule s'active d'elle-même. */
            video.addEventListener('error', function () {
                indisponible = true;
                media.classList.remove('carte-media--joue');
            }, true);

            video.addEventListener('canplay', function () {
                if (survolee && !indisponible) {
                    media.classList.add('carte-media--joue');
                }
            });

            function charger() {
                if (chargee) { return; }
                chargee = true;

                video.querySelectorAll('source[data-src]').forEach(function (source) {
                    source.src = source.dataset.src;
                });

                video.load();
            }

            function lancer() {
                survolee = true;
                if (indisponible) { return; }

                charger();

                /* play() renvoie une promesse qui est rejetée si le
                   navigateur refuse la lecture (économie de données,
                   onglet en arrière-plan, fichier absent). On
                   l'attrape pour ne pas laisser d'erreur non gérée
                   dans la console : le refus n'est pas un bug,
                   l'image reste affichée. */
                var promesse = video.play();
                if (promesse && typeof promesse.catch === 'function') {
                    promesse.catch(function () {});
                }

                if (video.readyState >= 3) {
                    media.classList.add('carte-media--joue');
                }
            }

            function arreter() {
                survolee = false;
                media.classList.remove('carte-media--joue');

                /* On laisse le fondu de sortie se terminer avant de
                   figer la vidéo : la couper net ferait réapparaître
                   sa première image par-dessus la photo. */
                setTimeout(function () {
                    if (media.classList.contains('carte-media--joue')) { return; }
                    video.pause();
                    video.currentTime = 0;
                }, 420);
            }

            var carte = media.closest('.carte-projet');
            if (!carte) { return; }

            carte.addEventListener('mouseenter', lancer);
            carte.addEventListener('mouseleave', arreter);

            /* Le clavier doit obtenir la même chose que la souris :
               focusin se déclenche quand le lien de la carte reçoit
               le focus par Tab. */
            carte.addEventListener('focusin', lancer);
            carte.addEventListener('focusout', function (evenement) {
                /* focusout part aussi quand le focus se déplace à
                   l'intérieur de la carte : on ne coupe que s'il en
                   est vraiment sorti. */
                if (carte.contains(evenement.relatedTarget)) { return; }
                arreter();
            });
        });
    }

    /* ========================================================
       2. FILTRE PAR TECHNOLOGIE
       ========================================================
       Chaque carte porte ses technologies dans un attribut
       data-tech. Le filtre compare, et masque par `hidden`
       plutôt que par une classe : un élément `hidden` sort de
       l'arbre d'accessibilité, donc un lecteur d'écran ne lit
       pas les projets masqués.

       Le nombre de résultats est annoncé dans une région
       aria-live : sans cela, un utilisateur de lecteur d'écran
       appuie sur un bouton et n'apprend jamais ce qui a changé. */
    function preparerLesFiltres() {
        var barre = document.querySelector('.filtres');
        if (!barre) { return; }

        var boutons = barre.querySelectorAll('.filtre');
        var cartes  = document.querySelectorAll('.carte-projet');
        var annonce = document.querySelector('[data-annonce-filtre]');

        if (!boutons.length || !cartes.length) { return; }

        function appliquer(choix) {
            var visibles = 0;

            cartes.forEach(function (carte) {
                var techs = (carte.dataset.tech || '').split(/\s+/);
                var garde = choix === 'tous' || techs.indexOf(choix) !== -1;

                carte.hidden = !garde;
                if (garde) { visibles += 1; }
            });

            boutons.forEach(function (bouton) {
                bouton.setAttribute('aria-pressed',
                    bouton.dataset.filtre === choix ? 'true' : 'false');
            });

            if (annonce) {
                annonce.textContent = visibles > 1
                    ? visibles + ' projets affichés'
                    : visibles + ' projet affiché';
            }

            /* La page vient de changer de hauteur : les repères de
               ScrollTrigger pointent sur l'ancienne mise en page. */
            if (window.ScrollTrigger) {
                window.ScrollTrigger.refresh();
            }
        }

        boutons.forEach(function (bouton) {
            bouton.addEventListener('click', function () {
                appliquer(bouton.dataset.filtre);
            });
        });
    }

    preparerLesVideos();
    preparerLesFiltres();
}());
