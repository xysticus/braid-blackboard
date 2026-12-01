(* Le film des suffixes (banc d'essai, 2026-11-30, question de l'utilisateur sur les conjugaisons locales de calcule_autofn_de_tresse).

   calcule_autofn_de_tresse lit le mot de droite à gauche : après les j dernières lettres, on a l'automorphisme du suffixe de longueur j, et
   la lettre suivante σᵢ, ajoutée à gauche, change seulement deux images : (wᵢ, wᵢ₊₁) → (wᵢ wᵢ₊₁ wᵢ⁻¹, wᵢ) (mouvement de Hurwitz). Sur le
   dessin, c'est un demi-tour le long de l'arc c qui longe le lacet i, du trou p qu'il entoure jusque près du clou, puis le lacet i + 1
   jusqu'au trou q : p et q échangent leurs places en glissant le long de c, et le reste du méandre ne bouge que poussé par eux.

   Le film est celui de la triangulation mobile (Film, maillage grossier) : les lacets sont rangés le long des arêtes, les trous sont des
   sommets ; quand un trou bouge, les lacets sont poussés, jamais traversés (flips de Delaunay, tension). Le résultat ne dépend que de la
   façon dont p et q tournent l'un autour de l'autre, relativement aux autres trous et au clou : p suit c, q suit c à l'envers, décalé d'un
   côté. Le côté choisit σᵢ ou σᵢ⁻¹ : on essaie un côté, on relit les mots à la fin et on les compare à calcule_autofn_de_tresse ; sinon,
   l'autre côté. *)

open Triangulation

(* La polyligne fermée d'une courbe du film : ses points, du clou au clou. *)
let points film k = Array.of_list (List.map (Maillage.position film.Film.maillage) (List.nth film.Film.courbes k))

(* Le nombre d'enroulement d'une polyligne fermée autour d'un point. *)
let enroulement (pts : point array) (c : point) =
  let n = Array.length pts and w = ref 0 in
  for k = 0 to n - 1 do
    let a = pts.(k) and b = pts.((k + 1) mod n) in
    let cote = ((b.x -. a.x) *. (c.y -. a.y)) -. ((c.x -. a.x) *. (b.y -. a.y)) in
    if a.y <= c.y then (if b.y > c.y && cote > 0. then incr w) else if b.y <= c.y && cote < 0. then decr w
  done;
  !w

(* La place (de gauche à droite) du trou qu'entoure la courbe k. *)
let place_entouree film k =
  let pts = points film k and trous = Film.positions_des_trous film in
  let r = ref (-1) in
  Array.iteri (fun j t -> if enroulement pts t <> 0 then r := j) trous;
  if !r < 0 then failwith "suffixes : un lacet n'entoure aucun trou";
  !r

let longueur_de a b = Float.hypot (b.x -. a.x) (b.y -. a.y)

(* La polyligne ré-échantillonnée à pas [pas] au plus. *)
let densifie pas (pts : point list) =
  match pts with
  | [] -> []
  | p0 :: _ ->
      let r = ref [ p0 ] in
      let rec suite prec = function
        | [] -> ()
        | p :: reste ->
            let n = max 1 (int_of_float (Float.ceil (longueur_de prec p /. pas))) in
            for j = 1 to n do
              let f = float j /. float n in
              r := { x = prec.x +. (f *. (p.x -. prec.x)); y = prec.y +. (f *. (p.y -. prec.y)) } :: !r
            done;
            suite p reste
      in
      suite p0 (List.tl pts);
      List.rev !r

(* Le chemin de p : de p au point le plus proche du lacet i, le long du lacet jusqu'à [r0] du clou par le bout [bout_i] (0 : début,
   1 : fin), un arc de rayon r0 autour du clou par l'angle vide jusqu'au bout [bout_j] du lacet i + 1, le long de lui jusqu'au point le
   plus proche de q. *)
let chemin film ~i ~bout_i ~bout_j ~p ~q ~r0 ~sens_arc =
  let clou = film.Film.maillage.Maillage.pos.(film.Film.clou) in
  let li = points film (i - 1) and lj = points film i in
  let plus_proche (pts : point array) (t : point) =
    let m = ref 0 in
    Array.iteri (fun k a -> if longueur_de a t < longueur_de pts.(!m) t then m := k) pts;
    !m
  in
  (* le long d'une polyligne, de l'indice a vers le bout donné, tant qu'on est à plus de r0 du clou *)
  let vers_le_bout (pts : point array) a bout =
    let n = Array.length pts in
    let r = ref [] and k = ref a and fini = ref false in
    while not !fini do
      if longueur_de pts.(!k) clou < r0 then fini := true
      else begin
        r := pts.(!k) :: !r;
        if bout = 0 then (if !k = 0 then fini := true else decr k) else if !k = n - 1 then fini := true else incr k
      end
    done;
    List.rev !r
  in
  let aller = vers_le_bout li (plus_proche li p) bout_i in
  let retour = List.rev (vers_le_bout lj (plus_proche lj q) bout_j) in
  let angle (t : point) = Float.atan2 (t.y -. clou.y) (t.x -. clou.x) in
  let a0 = angle (match List.rev aller with t :: _ -> t | [] -> p) and a1 = angle (match retour with t :: _ -> t | [] -> q) in
  (* l'arc autour du clou, dans le sens qui traverse l'angle vide entre les deux lacets *)
  let da = let d = a1 -. a0 in if sens_arc > 0. then (if d < 0. then d +. (2. *. Float.pi) else d) else if d > 0. then d -. (2. *. Float.pi) else d in
  let arc = List.init 17 (fun k -> let a = a0 +. (da *. float k /. 16.) in { x = clou.x +. (r0 *. cos a); y = clou.y +. (r0 *. sin a) }) in
  (p :: aller) @ arc @ retour @ [ q ]

(* La polyligne décalée vers sa gauche de d sin(π t), t allant de 0 à 1 le long des points : les bouts ne bougent pas. *)
let decale d (pts : point array) =
  let n = Array.length pts in
  Array.mapi
    (fun k p ->
      let a = pts.(max 0 (k - 1)) and b = pts.(min (n - 1) (k + 1)) in
      let l = longueur_de a b and dk = d *. sin (Float.pi *. float k /. float (max 1 (n - 1))) in
      if l < 1e-9 then p else { x = p.x -. (dk *. (b.y -. a.y) /. l); y = p.y +. (dk *. (b.x -. a.x) /. l) })
    pts

(* Le point à la fraction u (de la longueur) d'une polyligne. *)
let au (pts : point array) u =
  let n = Array.length pts in
  let cumul = Array.make n 0. in
  for k = 1 to n - 1 do cumul.(k) <- cumul.(k - 1) +. longueur_de pts.(k - 1) pts.(k) done;
  let s = u *. cumul.(n - 1) in
  let k = ref 0 in
  while !k < n - 2 && cumul.(!k + 1) < s do incr k done;
  let a = pts.(!k) and b = pts.(!k + 1) in
  let l = cumul.(!k + 1) -. cumul.(!k) in
  let f = if l < 1e-12 then 0. else (s -. cumul.(!k)) /. l in
  { x = a.x +. (f *. (b.x -. a.x)); y = a.y +. (f *. (b.y -. a.y)) }

let lisse u = u *. u *. (3. -. (2. *. u))

(* Les directions, au clou, des deux bouts de chaque courbe : (angle, courbe, bout). *)
let directions_au_clou film =
  let clou = film.Film.maillage.Maillage.pos.(film.Film.clou) in
  List.concat
    (List.init (List.length film.Film.courbes) (fun k ->
         let pts = points film k in
         let n = Array.length pts in
         (* l'angle compté depuis la verticale vers le bas (y vers le bas : π/2), de 0 à 2π : de gauche à droite pour les brins qui montent *)
         let dir (t : point) = Float.rem (Float.atan2 (t.y -. clou.y) (t.x -. clou.x) -. (Float.pi /. 2.) +. (4. *. Float.pi)) (2. *. Float.pi) in
         [ (dir pts.(1), k, 0); (dir pts.(n - 2), k, 1) ]))

(* La distance du point c au segment [a, b]. *)
let distance_segment (a : point) (b : point) (c : point) =
  let abx = b.x -. a.x and aby = b.y -. a.y in
  let l2 = Float.max ((abx *. abx) +. (aby *. aby)) 1e-12 in
  let u = Float.min 1. (Float.max 0. ((((c.x -. a.x) *. abx) +. ((c.y -. a.y) *. aby)) /. l2)) in
  longueur_de { x = a.x +. (u *. abx); y = a.y +. (u *. aby) } c

(* Les segments [a, b] et [c, d] se coupent-ils (intérieurs, hors des bouts communs) ? *)
let se_coupent (a : point) (b : point) (c : point) (d : point) =
  let cote (p : point) (q : point) (r : point) = ((q.x -. p.x) *. (r.y -. p.y)) -. ((q.y -. p.y) *. (r.x -. p.x)) in
  let d1 = cote c d a and d2 = cote c d b and d3 = cote a b c and d4 = cote a b d in
  ((d1 > 0. && d2 < 0.) || (d1 < 0. && d2 > 0.)) && ((d3 > 0. && d4 < 0.) || (d3 < 0. && d4 > 0.))

(* L'angle (signé, dans ]−π, π]) sous lequel on voit le segment [a, b] depuis o. *)
let angle_vu (o : point) (a : point) (b : point) =
  let ax = a.x -. o.x and ay = a.y -. o.y and bx = b.x -. o.x and by = b.y -. o.y in
  Float.atan2 ((ax *. by) -. (ay *. bx)) ((ax *. bx) +. (ay *. by))

(* Les passages d'un segment [a, b] au-dessus des obstacles : la demi-droite verticale qui monte de chaque obstacle (y vers le bas : y plus
   petit) est coupée de gauche à droite (+ (o + 1)) ou de droite à gauche (− (o + 1)), dans l'ordre le long du segment. Ces demi-droites
   découpent le plan privé des obstacles en une région simplement connexe : deux chemins de mêmes bouts sont équivalents (déformables l'un
   en l'autre sans traverser d'obstacle) si et seulement si leurs suites de passages, simplifiées (o puis −o s'annulent), sont égales. *)
let passages (obs : (point * float) array) (a : point) (b : point) =
  let l = ref [] in
  Array.iteri
    (fun o ((c : point), _) ->
      if (a.x < c.x) <> (b.x < c.x) then begin
        let t = (c.x -. a.x) /. (b.x -. a.x) in
        if a.y +. (t *. (b.y -. a.y)) < c.y then l := (t, if b.x > a.x then o + 1 else -(o + 1)) :: !l
      end)
    obs;
  List.map snd (List.sort compare !l)

(* La distance de deux segments (qui ne se coupent pas : sinon 0). *)
let distance_segments (a : point) (b : point) (c : point) (d : point) =
  if se_coupent a b c d then 0.
  else Float.min (Float.min (distance_segment a b c) (distance_segment a b d)) (Float.min (distance_segment c d a) (distance_segment c d b))

(* Le chemin tendu comme un fil entre des clous plantés ([obstacles] : (point, marge)) : depuis chaque point i, on saute au point j le plus loin
   que l'on peut rejoindre en ligne droite, si ce raccourci passe à plus de sa marge de chaque obstacle et lui est équivalent : la suite
   simplifiée des passages du morceau de i à j (tenue à jour de proche en proche, comme une pile) est celle du raccourci. Il doit aussi rester
   à [ecartement] du reste du chemin : q suit le même chemin à l'envers, décalé ; si deux parties du chemin se touchaient (deux tours autour
   du même trou, tendus à la même distance), p et q s'y frôleraient plus d'une fois, et chaque frôlement ajouterait un enroulement. Tous les j
   sont essayés ; passes répétées tant que le chemin raccourcit. *)
let tendre ?(passes = 4) ?(depart = -1) ?(arrivee = -1) ~ecartement obstacles (pts : point array) =
  let obs = Array.of_list obstacles in
  (* [depart], [arrivee] : les indices (de 0) des obstacles où le chemin part et arrive (p et q) ; les tours autour d'eux, en tête et en
     queue, ne comptent pas (un arc qui s'enroule autour de son bout se déroule en faisant tourner ce bout sur lui-même) *)
  let sans_bouts debut fin mot =
    let rec ote o = function l :: r when abs l = o + 1 -> ote o r | m -> m in
    let mot = if debut then ote depart mot else mot in
    if fin then List.rev (ote arrivee (List.rev mot)) else mot
  in
  let passe (pts : point array) =
    let n = Array.length pts in
    let r = ref [ pts.(0) ] and i = ref 0 in
    while !i < n - 1 do
      let pile = ref [] and meilleur = ref (!i + 1) in
      (* le raccourci de i à j reste-t-il à [ecartement] du chemin déjà tendu (sans son dernier segment) et de ce qui reste après j (sans le
         segment qui part de j) ? *)
      let ecarte j =
        let a = pts.(!i) and b = pts.(j) in
        let loin (u : point) (v : point) =
          (* les boîtes d'abord : un segment loin de la boîte du raccourci est loin de lui *)
          Float.max u.x v.x < Float.min a.x b.x -. ecartement || Float.min u.x v.x > Float.max a.x b.x +. ecartement
          || Float.max u.y v.y < Float.min a.y b.y -. ecartement || Float.min u.y v.y > Float.max a.y b.y +. ecartement
          || distance_segments a b u v >= ecartement
        in
        let rec deja = function u :: (v :: _ as reste) -> (match reste with [ _ ] -> true | _ -> loin u v && deja reste) | _ -> true in
        let ok = ref (deja (List.rev !r)) and m = ref (j + 1) in
        while !ok && !m <= n - 2 do if not (loin pts.(!m) pts.(!m + 1)) then ok := false; incr m done;
        !ok
      in
      for j = !i + 1 to n - 1 do
        (* la suite simplifiée des passages du chemin de i à j, à l'envers (le dernier passage en tête) *)
        List.iter (fun l -> pile := (match !pile with h :: q when h = -l -> q | _ -> l :: !pile)) (passages obs pts.(j - 1) pts.(j));
        if j > !i + 1
           && Array.for_all (fun ((c : point), marge) -> c = pts.(!i) || c = pts.(j) || distance_segment pts.(!i) pts.(j) c >= marge) obs
           && (let debut = !i = 0 and fin = j = n - 1 in
               sans_bouts debut fin (List.rev !pile) = sans_bouts debut fin (passages obs pts.(!i) pts.(j)))
           && ecarte j
        then meilleur := j
      done;
      r := pts.(!meilleur) :: !r;
      i := !meilleur
    done;
    Array.of_list (List.rev !r)
  in
  let rec repete n pts = let q = passe pts in if n = 0 || Array.length q = Array.length pts then q else repete (n - 1) q in
  repete (passes - 1) pts

(* Le chemin tendu, ou le chemin entier le long des lacets (le film reprend le chemin entier si le tendu ne redonne pas les mots attendus). *)
type tension = Tendu | Entier

(* Un demi-tour : la lettre [sigma] ajoutée à gauche du suffixe [suffixe] (le film est dans l'état du suffixe). [cote] : de quel côté q passe.
   Rend le film à la fin et les images (film, écart) à rendre, ou None si un triangle se retourne. *)
(* [marge_large] : le chemin tendu passe plus loin des autres trous (3 écarts, au moins 30 px pour 800 de large, au lieu de 2 écarts) ;
   les chemins sont plus longs ; [ralenti] : le demi-tour de p et q est joué environ trois fois plus lentement. *)
(* [croisement] : le rayon voulu du demi-tour de p et q (où ils se croisent) multiplié par ce facteur (0,6, 1 ou 1,6 dans le banc) ;
   [brins] : l'écart que la tension garde entre deux brins, multiplié par ce facteur (0,7, 1 ou 1,4). *)
(* [par_traversees] : les flips de [Maillage.delaunay_par_traversees] (une arête est aussi retournée si les brins la traversent moins après) :
   les faisceaux de brins suivent des arêtes qui mènent à leur trou au lieu de longer de longues arêtes qu'ils traversent en biais. *)
let demi_tour ?(marge_large = false) ?(ralenti = true) ?(croisement = 1.) ?(brins = 1.) ?(par_traversees = false) ?(adapte = false) ?(prudent = false) ~vitesse ~cote ~tension film (sigma : Tresses.sigma Tresses.lettre) ~suffixe =
  let i = sigma.Tresses.indice in
  let nb = film.Film.nb_trous in
  let d_avant = film.Film.dispositions.(film.Film.etape) in
  let d_apres = Film.disposition nb film.Film.largeur (Tresses.etat_de_tresse ~nb_trous:nb (sigma :: suffixe)) in
  let a = place_entouree film (i - 1) and b = place_entouree film i in
  let trous = Film.positions_des_trous film in
  let p = trous.(a) and q = trous.(b) in
  (* les bouts des lacets i et i + 1 voisins au clou : deux directions consécutives, le lacet i avant le lacet i + 1, sans passer par la
     verticale vers le bas (l'angle vide du dessous, côté bord, ferait tourner les trous autour du clou : un autre demi-tour) *)
  let dirs = List.sort compare (directions_au_clou film) in
  let nd = List.length dirs in
  let tab = Array.of_list dirs in
  let choix = ref None in
  for k = 0 to nd - 2 do
    let (_, c1, b1) = tab.(k) and (_, c2, b2) = tab.(k + 1) in
    if c1 = i - 1 && c2 = i then choix := Some (b1, b2, 1.)
  done;
  let bout_i, bout_j, sens_arc = match !choix with Some c -> c | None -> failwith "suffixes : les lacets i et i + 1 ne sont pas voisins au clou" in
  let ecart = d_avant.Film.ecart in
  (* le rayon de l'arc autour du clou, et le décalage du chemin de q : assez petits pour rester au-dessus du clou, dans l'angle vide *)
  let r0 = Float.min (3. *. ecart) (20. *. film.Film.largeur /. 400.) in
  let brut = Array.of_list (chemin film ~i ~bout_i ~bout_j ~p ~q ~r0 ~sens_arc) in
  (* [tension] : le chemin tendu entre les autres trous et le clou, qu'il ne frôle pas *)
  let brut =
    if tension = Entier then brut
    else begin
      let clou = film.Film.maillage.Maillage.pos.(film.Film.clou) in
      let marge =
        (* deux écarts (20 px pour 800 de large) ; trois avec la marge élargie. (Avant le 2026-12-01 : 0,6 écart, 1,2 élargie : le chemin le plus
           court frôlait les autres trous, et deux trous se croisaient à quelques pixels alors qu'ils avaient de la place ; à 3 ou 4 écarts par
           défaut, les chemins, forcés autrement, se rapprochent ailleurs) *)
        if marge_large then Float.max (3. *. ecart) (30. *. film.Film.largeur /. 800.) else Float.max (2. *. ecart) (20. *. film.Film.largeur /. 800.)
      in
      (* les obstacles : le clou, les autres trous, et p et q eux-mêmes (les lacets i et i + 1 font des détours autour d'eux, que l'arc du
         demi-tour garde : un chemin qui les perdrait ferait un autre demi-tour) ; la marge de p et de q ne compte pas pour les raccourcis qui
         en partent ou y arrivent *)
      let obstacles = (clou, 0.8 *. r0) :: List.map (fun j -> (trous.(j), marge)) (List.init nb Fun.id) in
      tendre ~depart:(1 + a) ~arrivee:(1 + b) ~ecartement:(2.5 *. Float.min (0.4 *. ecart) (0.4 *. r0)) obstacles brut
    end
  in
  let c = Array.of_list (densifie 2. (Array.to_list brut)) in
  (* le mouvement, en quatre temps : approche (p et q avancent l'un vers l'autre le long du chemin, jusqu'à ρ d'un point de rencontre choisi
     là où les autres trous et le clou sont le plus loin), demi-tour autour de leur milieu sur un cercle de rayon ρ (sens [cote] : σᵢ ou σᵢ⁻¹),
     joué au ralenti, départ (chacun jusqu'à la place de l'autre), glissement de tous vers les places du nouvel état. (Avant : q passait à côté
     de p, décalé de quelques pixels : ils se croisaient de trop près, et trop vite.) *)
  let cu = Array.make (Array.length c) 0. in
  for k = 1 to Array.length c - 1 do cu.(k) <- cu.(k - 1) +. longueur_de c.(k - 1) c.(k) done;
  let l = cu.(Array.length c - 1) in
  let a_l s =
    let s = Float.max 0. (Float.min l s) and k = ref 0 in
    while !k < Array.length c - 2 && cu.(!k + 1) < s do incr k done;
    let d = cu.(!k + 1) -. cu.(!k) in
    let f = if d < 1e-12 then 0. else (s -. cu.(!k)) /. d in
    { x = c.(!k).x +. (f *. (c.(!k + 1).x -. c.(!k).x)); y = c.(!k).y +. (f *. (c.(!k + 1).y -. c.(!k).y)) }
  in
  let clou = film.Film.maillage.Maillage.pos.(film.Film.clou) in
  let autres = clou :: List.filteri (fun k _ -> k <> a && k <> b) (Array.to_list trous) in
  let degagement s = let m = a_l s in List.fold_left (fun acc o -> Float.min acc (longueur_de o m)) infinity autres in
  let s_m = ref (l /. 2.) in
  (* sur presque tout le chemin (de 8 à 92 %), là où il y a le plus de place pour le cercle du demi-tour *)
  for k = 0 to 80 do
    let s = l *. (0.08 +. (0.84 *. float k /. 80.)) in
    let place s = Float.min (degagement s) (Float.min s (l -. s)) in
    if place s > place !s_m then s_m := s
  done;
  let s_m = !s_m in
  let e800 = film.Film.largeur /. 800. in
  (* le rayon du demi-tour : comme dans le film de la triangulation, la moitié de la distance de p à q (ils tournent sans se rapprocher
     d'abord quand le chemin est direct), borné par la place autour (les autres trous, le clou) et par le chemin. (Avant : 14 à 40 px pour
     800 de large et au plus 0,45 fois la moitié du chemin : deux trous voisins se rapprochaient jusqu'à 45 % de leur distance avant de
     tourner, et se frôlaient alors qu'ils avaient de la place.) *)
  let ancien = Float.min (croisement *. Float.min (Float.max (2. *. ecart) (14. *. e800)) (40. *. e800)) (Float.min (0.7 *. degagement s_m) (0.45 *. Float.min s_m (l -. s_m))) in
  let marge_cercle = Float.max (2. *. ecart) (14. *. e800) in
  (* le cercle du demi-tour pour un rayon voulu : sur un chemin courbe, son centre (milieu de la corde) s'écarte du chemin ; il doit rester à
     [marge_cercle] des autres trous et du clou *)
  let cercle rho = let pa = a_l (s_m -. rho) and qa = a_l (s_m +. rho) in
    let c = { x = (pa.x +. qa.x) /. 2.; y = (pa.y +. qa.y) /. 2. } and r = longueur_de pa qa /. 2. in
    List.for_all (fun o -> longueur_de o c -. r >= marge_cercle) autres
    && c.x -. r >= marge_cercle && c.x +. r <= film.Film.largeur -. marge_cercle && c.y -. r >= marge_cercle && c.y +. r <= film.Film.hauteur -. marge_cercle in
  let rho = croisement *. Float.max (longueur_de p q /. 2.) (14. *. e800) in
  let rho = Float.min rho (Float.min (0.7 *. degagement s_m) (Float.min s_m (l -. s_m))) in
  let rec reduit rho n = if rho <= ancien || n = 0 || cercle rho then Float.max rho ancien else reduit (0.85 *. rho) (n - 1) in
  let rho = reduit rho 30 in
  (* [prudent] : l'ancien rayon, si le demi-tour a échoué avec celui-ci *)
  let rho = if prudent then ancien else rho in
  let pa = a_l (s_m -. rho) and qa = a_l (s_m +. rho) in
  let centre = { x = (pa.x +. qa.x) /. 2.; y = (pa.y +. qa.y) /. 2. } and r = longueur_de pa qa /. 2. in
  let angle0 = Float.atan2 (pa.y -. centre.y) (pa.x -. centre.x) in
  (* le ralenti du demi-tour : il dure comme un chemin [1 / lent] fois plus long que son arc *)
  let lent = if ralenti then 0.35 else 1. in
  let l1 = Float.max (s_m -. rho) (l -. s_m -. rho) and l2 = Float.pi *. r /. lent in
  let l3 = l1 in
  let avant = Film.positions_des_trous film in
  let place_echangee j = if j = a then avant.(b) else if j = b then avant.(a) else avant.(j) in
  let arrivee j = let k = if j = a then b else if j = b then a else j in { x = d_apres.Film.abscisses.(k); y = avant.(j).y } in
  let glissement = Array.fold_left Float.max 1. (Array.init nb (fun j -> longueur_de (place_echangee j) (arrivee j))) in
  let longueur = l1 +. l2 +. l3 +. glissement in
  let position_du_trou u j =
    let t = u *. longueur in
    if t > l1 +. l2 +. l3 then begin
      let w = lisse ((t -. l1 -. l2 -. l3) /. glissement) and d = place_echangee j and f = arrivee j in
      { x = d.x +. (w *. (f.x -. d.x)); y = d.y +. (w *. (f.y -. d.y)) }
    end
    else if j <> a && j <> b then avant.(j)
    else if t <= l1 then begin
      let f = t /. Float.max 1e-9 l1 in
      if j = a then a_l (f *. (s_m -. rho)) else a_l (l -. (f *. (l -. s_m -. rho)))
    end
    else if t <= l1 +. l2 then begin
      let th = angle0 +. (cote *. Float.pi *. lisse ((t -. l1) /. l2)) in
      let pp = { x = centre.x +. (r *. cos th); y = centre.y +. (r *. sin th) } in
      if j = a then pp else { x = (2. *. centre.x) -. pp.x; y = (2. *. centre.y) -. pp.y }
    end
    else begin
      let f = (t -. l1 -. l2) /. Float.max 1e-9 l3 in
      if j = a then a_l (s_m +. rho +. (f *. (l -. s_m -. rho))) else a_l ((s_m -. rho) *. (1. -. f))
    end
  in
  (* la vitesse constante : le nombre d'images est proportionnel au chemin (échange et glissement), entre 12 et 2000 (seul un chemin entier de
     secours, très long, est accéléré) *)
  let images = max 12 (min 2000 (int_of_float (Float.round (longueur /. vitesse)))) in
  let sous_pas = max (4 * images) (int_of_float (Float.ceil (longueur /. 1.5))) in
  let rendus = ref [] in
  (* un pas de u0 à u1 : les trous à leurs places de u1, puis Delaunay et un peu de tension ; si un triangle se retourne (deux trous qui
     se croisent de près), le pas est coupé en deux, jusqu'à 12 fois *)
  let rec avance film u0 u1 profondeur =
    let pos = Array.copy film.Film.maillage.Maillage.pos in
    Array.iteri (fun j s -> pos.(s) <- position_du_trou u1 j) film.Film.trous;
    let m = Maillage.deplace film.Film.maillage pos in
    if Maillage.valide m then begin
      let maillage, courbes = (if par_traversees then Maillage.delaunay_par_traversees else Maillage.delaunay) m film.Film.courbes in
      let e = brins *. (d_avant.Film.ecart +. (u1 *. (d_apres.Film.ecart -. d_avant.Film.ecart))) in
      Some (Film.tend ~adapte { film with Film.maillage; courbes } 0.15 e)
    end
    else if profondeur >= 12 then None
    else
      let um = (u0 +. u1) /. 2. in
      match avance film u0 um (profondeur + 1) with None -> None | Some f -> avance f um u1 (profondeur + 1)
  in
  let rec boucle k film =
    if k > sous_pas then Some film
    else begin
      let u0 = lisse (float (k - 1) /. float sous_pas) and u = lisse (float k /. float sous_pas) in
      match avance film u0 u 0 with
      | None -> None
      | Some film ->
        let e = brins *. (d_avant.Film.ecart +. (u *. (d_apres.Film.ecart -. d_avant.Film.ecart))) in
        (* les images : aux sous-pas k = arrondi (f sous_pas / images), f = 1 .. images ; la dernière est la fin du demi-tour *)
        if List.length !rendus < images && k = int_of_float (Float.round (float (List.length !rendus + 1) *. float sous_pas /. float images)) then
          rendus := (film, e) :: !rendus;
        boucle (k + 1) film
    end
  in
  match boucle 1 film with
  | None -> None
  | Some fin ->
      (* p et q ont échangé leurs places ; la courbe qui suivait p devient le lacet i + 1 (wᵢ), l'autre le lacet i *)
      let trous = Array.copy fin.Film.trous in
      trous.(a) <- fin.Film.trous.(b);
      trous.(b) <- fin.Film.trous.(a);
      let fin = { fin with Film.trous; dispositions = [| d_apres |]; etape = 0 } in
      Some (fin, List.rev !rendus)

(* Les courbes i - 1 et i échangées dans la liste. *)
let echange_courbes film i =
  let cs = Array.of_list film.Film.courbes in
  let t = cs.(i - 1) in
  cs.(i - 1) <- cs.(i);
  cs.(i) <- t;
  { film with Film.courbes = Array.to_list cs }

(* Le film : [rendu film ecart lettre pas nb] à chaque image (lettre : le nombre de lettres ajoutées, de 1 ; pas : le rang de l'image dans
   la lettre, de 1 à nb ; l'image de départ : 0, 0, 0). Les trous vont à vitesse constante ([vitesse] pixels par image, 6 pour 800 de large
   comme le film de la triangulation) : chaque lettre a un nombre d'images proportionnel à son chemin. Rend le nombre de lettres où aucun côté ne redonne les mots
   attendus (le film continue alors avec le meilleur essai). *)
(* Le nombre de lettres faites par le chemin tendu au dernier appel de [film] (les autres : par le chemin entier). *)
let compte_tendus = ref 0

(* [tendu] (vrai par défaut) : les trous suivent d'abord le chemin tendu ; faux : toujours le chemin entier le long des lacets. *)
let film ?vitesse ?(hauteur = 800.) ?(largeur = 800.) ?(tendu = true) ?marge_large ?ralenti ?croisement ?(brins = 1.) ?par_traversees ?adapte ~rendu tresse =
  let vitesse = match vitesse with Some v -> v | None -> Film.vitesse_par_defaut *. largeur /. 800. in
  compte_tendus := 0;
  let nb = List.fold_left (fun m (l : Tresses.sigma Tresses.lettre) -> max m l.indice) 1 tresse + 1 in
  let base = Tresses.lettre_de_entier (nb - 1) in
  let depart = Film.cree ~hauteur ~largeur ~grossier:true [ base; { base with Tresses.signe = Tresses.Moins } ] in
  let d0 = Film.disposition nb largeur (Tresses.etat_de_tresse ~nb_trous:nb []) in
  let depart = { depart with Film.dispositions = [| d0 |]; etape = 0 } in
  (* l'écart des brins voulu dès la première image *)
  let depart = if brins = 1. then depart else (let rec tend n f = if n = 0 then f else tend (n - 1) (Film.tend f 0.3 (brins *. d0.Film.ecart)) in tend 200 depart) in
  rendu depart (brins *. d0.Film.ecart) 0 0 0;
  let lettres = Array.of_list tresse and m = List.length tresse in
  let anomalies = ref 0 in
  let film = ref depart in
  let joue lettre rendus = let nb = List.length rendus in List.iteri (fun k (f, e) -> rendu f e lettre (k + 1) nb) rendus in
  for j = 0 to m - 1 do
    let sigma = lettres.(m - 1 - j) and suffixe = Array.to_list (Array.sub lettres (m - j) j) in
    let attendus = Array.to_list (Tresses.calcule_autofn_de_tresse ~nb_trous:nb (sigma :: suffixe)) in
    let essais (tension, prudent) = List.filter_map (fun cote -> Option.map (fun r -> (cote, r)) (demi_tour ?marge_large ?ralenti ?croisement ~brins ?par_traversees ?adapte ~prudent ~vitesse ~cote ~tension !film sigma ~suffixe)) [ 1.; -1. ] in
    let juste (fin, _) =
      let i = sigma.Tresses.indice in
      List.find_opt (fun f -> Film.mots f = attendus) [ echange_courbes fin i; fin ]
    in
    (* d'abord le chemin tendu ; s'il ne redonne pas les mots attendus, le chemin entier le long des lacets *)
    let trouve essais = List.find_map (fun (_, r) -> Option.map (fun f -> (f, snd r)) (juste r)) essais in
    (* le chemin tendu, puis le chemin entier : le premier dont les mots relus sont justes *)
    let rec essaie = function
      | [] -> (None, [])
      | t :: reste -> let e = essais t in (match trouve e with Some r -> (if fst t <> Entier then incr compte_tendus); (Some r, e) | None -> if reste = [] then (None, e) else essaie reste)
    in
    (* chaque chemin avec le rayon du demi-tour, puis avec l'ancien rayon (prudent) *)
    let resultat, essais = essaie (if tendu then [ (Tendu, false); (Tendu, true); (Entier, false); (Entier, true) ] else [ (Entier, false); (Entier, true) ]) in
    match resultat with
    | Some (fin, rendus) -> joue (j + 1) rendus; film := fin
    | None -> (
        incr anomalies;
        match essais with
        | (_, (fin, rendus)) :: _ -> joue (j + 1) rendus; film := echange_courbes fin sigma.Tresses.indice
        | [] -> failwith "suffixes : un triangle se retourne des deux côtés")
  done;
  !anomalies
