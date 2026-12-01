(** Transport et tension : étapes 3 et 3 bis du plan OCaml (voir [plan_ocaml.md]).
    Traduction de la classe [Film] de [python/Triangulation.py] : les trous tournent ([trous_au_temps],
    [place], [abscisses], [chemin_des_trous], [lettre]), les points des lacets suivent leurs arêtes, les flips
    gardent la triangulation de Delaunay, les brins se tendent ([monotone], [tend]) ; dessin en droites et congés
    ([portions_du_clou], [polyligne]) et relecture des mots ([mots]).

    Le constructeur [cree] ([Film.__init__] du Python) part du dessin d'un état de méandre ([etat_de_tresse],
    [dessin_etat] de [Tresses], [noeuds_de_polyligne] de [Triangulation], [disposition]).

    Choix : toujours persistant. [place], [tend] et [lettre] rendent un nouveau film ; seuls les tableaux de
    positions et de courbes sont recopiés à chaque sous-pas (quelques dizaines de sommets, quelques centaines de
    noeuds). *)

open Triangulation

val sens_de_sigma : float
(** [SENS_DE_SIGMA] = 1 : σ_i positif fait tourner la paire dans le sens horaire à l'écran (y vers le bas). *)

val vitesse_par_defaut : float
(** [VITESSE] = 6 : pixels parcourus par l'ensemble des trous à chaque image, pour 800 pixels de large. *)

val monotone : float list -> float list
(** Régression monotone croissante (moindres carrés) : on empile les valeurs en blocs, et deux blocs voisins
    dans le mauvais ordre fusionnent en leur moyenne pondérée. *)

type disposition = { abscisses : float array; ecart : float }
(** Le tuple [(xs, ecart)] du Python : abscisses des trous de gauche à droite, écart entre deux brins. *)

type t = {
  hauteur : float;
  largeur : float;
  nb_trous : int;
  dispositions : disposition array;  (** Une par image clé. *)
  milieux : disposition array;  (** Une par lettre : au milieu du demi-tour. *)
  etape : int;  (** Indice de l'image clé courante. *)
  maillage : Maillage.t;
  trous : sommet array;  (** [trous.(j)] : le sommet du trou à la place j (de gauche à droite). *)
  clou : sommet;
  haut : sommet array;  (** Rangée du bord haut, coins compris. *)
  bas : sommet array;  (** Rangée du bord bas, coins compris. *)
  decalage_bas : float;
  place_du_clou : int * float;  (** Le clou est entre [bas.(j)] et [bas.(j + 1)], à la fraction f. *)
  y_axe : float;
  courbes : courbe list;
}

val tend : ?degagement:float -> ?portee_sinus:float -> ?adapte:bool -> ?aretes:(Arete.t -> bool) -> t -> float -> float -> t
(** [tend film taux ecart] : un pas de tension. Chaque point est tiré, d'une fraction [taux] du chemin, vers
    l'endroit de son arête où ses deux voisins sont alignés avec lui ; puis, arête par arête, les points gardent
    leur ordre et restent à [ecart] les uns des autres perpendiculairement aux brins (ecart / sinus le long de
    l'arête, sinus borné à 0,3) et à [degagement] (par défaut [ecart]) des sommets. [portee_sinus] > 0 : le sinus
    est mesuré avec des points du brin à au moins cette distance. [adapte] (faux par défaut ; essai du banc) : sur une arête
    trop courte pour ses marges et ses écarts, marges et écarts rétrécissent ensemble et les brins se répartissent sur toute
    l'arête (sinon seuls les écarts rétrécissent, les brins s'entassent entre les deux marges). [aretes] : seules les arêtes qu'elle désigne
    sont tendues, les autres points ne bougent pas (le résultat sur ces arêtes est le même, chaque arête étant tendue à part). *)

val tend_courbes :
  ?degagement:float -> ?portee_sinus:float -> ?adapte:bool -> ?aretes:(Arete.t -> bool) -> Maillage.t -> courbe list -> float -> float -> courbe list
(** [tend_courbes maillage courbes taux ecart] : le même pas de tension, sur un maillage et des courbes. Pas de
    fonction à part en Python : les films d'arcs ([Arcs]) héritent de [Film.tend] ; ici ils l'appellent. *)

val trous_au_temps : t -> Tresses.sigma Tresses.lettre -> float -> point array * float array * float * float * float
(** [(positions des trous de gauche à droite, abscisses des places, milieu, rayon, angle)] au temps u de la
    lettre : glissement des places ([abscisses]) et demi-tour de la paire. *)

val place : t -> Tresses.sigma Tresses.lettre -> float -> t
(** Les sommets au temps u : trous, bords (qui se croisent sans se rejoindre), clou. À u = 1, les deux trous
    échangent leurs places et l'on passe à l'image clé suivante. *)

val abscisses : t -> float -> disposition
(** Au temps u de la lettre courante : interpolation linéaire de l'image clé vers le milieu de la lettre, puis
    du milieu vers l'image clé suivante. *)

val chemin_des_trous : ?echantillons:int -> t -> Tresses.sigma Tresses.lettre -> float array * float array
(** (temps échantillonnés, longueur cumulée du chemin parcouru par l'ensemble des trous). *)

val arrondi : float -> float
(** Le [round] du Python : au plus proche, et à l'entier pair en cas d'égalité ([arrondi 12.5 = 12.]). *)

val lettre :
  ?images:int -> ?sous_pas:int -> ?taux:float -> ?vitesse:float -> ?par_traversees:bool -> ?facteur_ecart:float -> ?adapte:bool ->
  ?rendu:(t -> float -> unit) -> t -> Tresses.sigma Tresses.lettre -> t * int
(** Un demi-tour à vitesse constante : à chaque sous-pas, [place], contrôle qu'aucun triangle ne s'est retourné
    (sinon [Failure]), [delaunay], [tend]. [rendu film ecart] est appelé à chaque image (tous les [sous_pas]
    sous-pas). Rend le film et le nombre d'images. [facteur_ecart] (1 par défaut ; le banc d'essai : 0,7 ou 1,4) multiplie l'écart que la tension garde entre
    brins. [par_traversees] (faux par défaut, comme le Python) : les arêtes sont
    aussi retournées pour que les brins aient moins d'arêtes à traverser ([Maillage.delaunay_par_traversees]). [adapte] : la tension de [tend]. *)

val portions_du_clou : t -> courbe -> ((int * int) * float) list
(** Les deux bouts d'une courbe attachés au clou : [((début, fin), x)], les indices [début .. fin - 1] des points
    avant le premier passage au-dessus de l'axe (puis après le dernier), et l'abscisse du passage. *)

val polyligne : ?lisse:bool -> ?part_du_conge:float -> t -> int -> point array
(** La polyligne dessinée de la courbe k : la ligne brisée de ses points (sans [lisse]), ou, avec, chaque coude
    arrondi par un congé (paire d'arcs tangents aux deux segments, au plus [part_du_conge] du plus court), et les
    brins du clou qui partent de l'axe perpendiculairement. *)

val polyligne_de_courbe :
  ?lisse:bool -> ?part_du_conge:float -> ?clou:float * float -> Maillage.t -> courbe -> point array
(** Le même dessin pour une courbe d'un maillage. [clou = (y_axe, ecart)] : les brins attachés au clou partent
    perpendiculairement à l'axe y = y_axe ; sans [clou], rien de tel (le [y_axe = -inf] des films d'arcs du
    Python). *)

val polylignes : ?lisse:bool -> t -> point array list
val positions_des_trous : t -> point array

val mots : ?lisse:bool -> t -> Tresses.Reduit.t list
(** Les mots relus sur le dessin ([lit_mot], trous triés par abscisse). *)

(** {1 Le constructeur} *)

val disposition : int -> float -> Tresses.etat -> disposition
(** [disposition nb_trous largeur etat] : la largeur de chaque intervalle de l'axe (y compris les deux des bords)
    est proportionnelle à 1 + le nombre de brins qui le traversent, donc l'écart entre deux points consécutifs de
    l'axe est le même partout. (Une méthode en Python, qui lit [nb_trous] et [largeur] dans le film.) *)

val cree : ?hauteur:float -> ?largeur:float -> ?tension:int -> ?cadre:bool -> ?grossier:bool -> ?facteur_ecart:float -> Tresses.tresse -> t
(** Le constructeur [Film(tresse, hauteur, largeur)] (800 × 800 par défaut) : dispositions des images clés et des
    milieux de lettre, dessin de départ ([dessin_etat]) replacé sur la disposition 0 et étiré dans la bande du
    haut, maillage de départ, courbes ([noeuds_de_polyligne]), puis [tension] pas de tension (400 par défaut,
    comme le Python, qui n'a pas cet argument). [cadre] (vrai par défaut) : le décalage des sommets du bord bas est choisi
    pour que tous restent dans le cadre dans toutes les dispositions de la tresse ; faux pour les films dont seul l'état de
    départ sert (le bouquet : les trous n'y suivent pas la tresse). [grossier] (faux par défaut, comme le Python) : le
    maillage est celui des films d'arcs ([Raccord.maillage_du_raccord] : trous, clou, bord convexe hors de l'image) au lieu
    des deux bandes en échelle ; [haut] et [bas] sont alors vides et les brins du clou partent en éventail. [facteur_ecart] : comme pour [lettre]. *)
