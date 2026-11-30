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

(* Le chemin tendu comme un fil entre des clous plantés ([obstacles] : (point, marge)) : depuis chaque point, on saute au point le plus loin
   (parmi i + 1, puis des sauts de moitié en moitié depuis le bout) que l'on peut rejoindre en ligne droite, si ce raccourci passe à plus de sa
   marge de chaque obstacle et ne fait le tour d'aucun (la boucle chemin + raccourci a un nombre d'enroulement nul autour de chacun). Deux
   passes. Les enroulements nuls ne suffisent pas toujours (un chemin peut s'entortiller autour de deux trous) : le film vérifie les mots à la
   fin et reprend le chemin entier s'il le faut. *)
let tendre obstacles (pts : point array) =
  let passe (pts : point array) =
    let n = Array.length pts in
    let permis i j =
      j = i + 1
      || List.for_all (fun ((o : point), marge) -> distance_segment pts.(i) pts.(j) o >= marge) obstacles
         && (let boucle = Array.sub pts i (j - i + 1) in
             List.for_all (fun (o, _) -> enroulement boucle o = 0) obstacles)
    in
    let r = ref [ pts.(0) ] and i = ref 0 in
    while !i < n - 1 do
      let rec cherche j = if j <= !i + 1 || permis !i j then max j (!i + 1) else cherche (!i + ((j - !i) / 2)) in
      let j = cherche (n - 1) in
      r := pts.(j) :: !r;
      i := j
    done;
    Array.of_list (List.rev !r)
  in
  passe (passe pts)

(* Un demi-tour : la lettre [sigma] ajoutée à gauche du suffixe [suffixe] (le film est dans l'état du suffixe). [cote] : de quel côté q passe.
   Rend le film à la fin et les images (film, écart) à rendre, ou None si un triangle se retourne. *)
let demi_tour ~images ~cote ~tendu film (sigma : Tresses.sigma Tresses.lettre) ~suffixe =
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
  (* [tendu] : le chemin tendu entre les autres trous et le clou, qu'il ne frôle pas *)
  let brut =
    if not tendu then brut
    else begin
      let clou = film.Film.maillage.Maillage.pos.(film.Film.clou) in
      let marge = Float.min (0.6 *. ecart) (15. *. film.Film.largeur /. 400.) in
      let obstacles = (clou, 0.8 *. r0) :: List.filter_map (fun j -> if j = a || j = b then None else Some (trous.(j), marge)) (List.init nb Fun.id) in
      tendre obstacles brut
    end
  in
  let c = Array.of_list (densifie 2. (Array.to_list brut)) in
  let n = Array.length c in
  let chemin_p = c and chemin_q = decale (cote *. Float.min (0.4 *. ecart) (0.4 *. r0)) (Array.init n (fun k -> c.(n - 1 - k))) in
  let y = p.y in
  (* les places au temps u, en deux temps : d'abord p et q s'échangent le long de leurs chemins, les autres trous immobiles (le côté où q
     passe décide seul du sens du demi-tour) ; puis tous glissent sur l'axe vers les places du nouvel état (dans l'ordre, sans se croiser) *)
  let longueur = Array.fold_left (fun (s, prec) t -> (s +. longueur_de prec t, t)) (0., c.(0)) c |> fst in
  let depart_axe j = if j = a then q.x else if j = b then p.x else d_avant.Film.abscisses.(j) in
  let arrivee_axe j = if j = a then d_apres.Film.abscisses.(b) else if j = b then d_apres.Film.abscisses.(a) else d_apres.Film.abscisses.(j) in
  let glissement = Array.fold_left Float.max 1. (Array.init nb (fun j -> Float.abs (arrivee_axe j -. depart_axe j))) in
  let u1 = longueur /. (longueur +. glissement) in
  let position_du_trou u j =
    if u <= u1 then begin
      let v = u /. u1 in
      if j = a then au chemin_p v else if j = b then au chemin_q v else { x = d_avant.Film.abscisses.(j); y }
    end
    else let w = lisse ((u -. u1) /. (1. -. u1)) in { x = depart_axe j +. (w *. (arrivee_axe j -. depart_axe j)); y }
  in
  let longueur = longueur +. glissement in
  let sous_pas = max (4 * images) (int_of_float (Float.ceil (longueur /. 1.5))) in
  let rendus = ref [] in
  (* un pas de u0 à u1 : les trous à leurs places de u1, puis Delaunay et un peu de tension ; si un triangle se retourne (deux trous qui
     se croisent de près), le pas est coupé en deux, jusqu'à 12 fois *)
  let rec avance film u0 u1 profondeur =
    let pos = Array.copy film.Film.maillage.Maillage.pos in
    Array.iteri (fun j s -> pos.(s) <- position_du_trou u1 j) film.Film.trous;
    let m = Maillage.deplace film.Film.maillage pos in
    if Maillage.valide m then begin
      let maillage, courbes = Maillage.delaunay m film.Film.courbes in
      let e = d_avant.Film.ecart +. (u1 *. (d_apres.Film.ecart -. d_avant.Film.ecart)) in
      Some (Film.tend { film with Film.maillage; courbes } 0.15 e)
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
        let e = d_avant.Film.ecart +. (u *. (d_apres.Film.ecart -. d_avant.Film.ecart)) in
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

(* Le film : [rendu film ecart] à chaque image, 1 + images × longueur du mot ; rend le nombre de lettres où aucun côté ne redonne les mots
   attendus (le film continue alors avec le meilleur essai). *)
(* Le nombre de lettres faites par le chemin tendu au dernier appel de [film] (les autres : par le chemin entier). *)
let compte_tendus = ref 0

let film ?(images = 48) ?(hauteur = 800.) ?(largeur = 800.) ~rendu tresse =
  compte_tendus := 0;
  let nb = List.fold_left (fun m (l : Tresses.sigma Tresses.lettre) -> max m l.indice) 1 tresse + 1 in
  let base = Tresses.lettre_de_entier (nb - 1) in
  let depart = Film.cree ~hauteur ~largeur ~grossier:true [ base; { base with Tresses.signe = Tresses.Moins } ] in
  let d0 = Film.disposition nb largeur (Tresses.etat_de_tresse ~nb_trous:nb []) in
  let depart = { depart with Film.dispositions = [| d0 |]; etape = 0 } in
  rendu depart d0.Film.ecart;
  let lettres = Array.of_list tresse and m = List.length tresse in
  let anomalies = ref 0 in
  let film = ref depart in
  for j = 0 to m - 1 do
    let sigma = lettres.(m - 1 - j) and suffixe = Array.to_list (Array.sub lettres (m - j) j) in
    let attendus = Array.to_list (Tresses.calcule_autofn_de_tresse ~nb_trous:nb (sigma :: suffixe)) in
    let essais tendu = List.filter_map (fun cote -> Option.map (fun r -> (cote, r)) (demi_tour ~images ~cote ~tendu !film sigma ~suffixe)) [ 1.; -1. ] in
    let juste (fin, _) =
      let i = sigma.Tresses.indice in
      List.find_opt (fun f -> Film.mots f = attendus) [ echange_courbes fin i; fin ]
    in
    (* d'abord le chemin tendu ; s'il ne redonne pas les mots attendus, le chemin entier le long des lacets *)
    let trouve essais = List.find_map (fun (_, r) -> Option.map (fun f -> (f, snd r)) (juste r)) essais in
    let essais_tendus = essais true in
    let resultat, essais = match trouve essais_tendus with Some r -> (Some r, essais_tendus) | None -> let e = essais false in (trouve e, e) in
    if !compte_tendus >= 0 && Option.is_some (trouve essais_tendus) then incr compte_tendus;
    match resultat with
    | Some (fin, rendus) -> List.iter (fun (f, e) -> rendu f e) rendus; film := fin
    | None -> (
        incr anomalies;
        match essais with
        | (_, (fin, rendus)) :: _ -> List.iter (fun (f, e) -> rendu f e) rendus; film := echange_courbes fin sigma.Tresses.indice
        | [] -> failwith "suffixes : un triangle se retourne des deux côtés")
  done;
  !anomalies
