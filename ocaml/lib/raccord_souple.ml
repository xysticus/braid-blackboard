(* Le raccord souple du film conforme (essai du 2026-11-29, idée de l'utilisateur), à la place de la triangulation : pendant le
   raccord, la ligne de chaque dessin se plie à chacun de ses pieds (Conforme.dessin_souple), et chaque pied va vers son partenaire
   dans l'autre dessin, pour que les deux dessins se rejoignent au milieu du raccord, où l'on passe de l'un à l'autre.

   Les partenaires viennent de l'action de σ sur l'état k (Tresses.agit_origines, puis Tresses.bigones) : un point de l'état k
   devient un point de l'état k + 1 non réduit (il glisse ou il tourne), où naissent aussi des points sur les arcs qui entrent dans
   le bloc ou en sortent ; la réduction annule des paires de points. Un pied qui garde une place dans l'état k + 1 et son image se
   rejoignent à mi-chemin ; un pied qui s'annule avec un autre pied de l'état k s'en approche ; un pied qui s'annule avec un pied
   né, ou un pied né qui reste, va vers le point de rencontre de son père. Les pieds du segment A–B ne bougent pas (voir [lignes]). *)


type t = {
  vers_nouveau : int array array;  (** pour chaque lacet, chaque point de l'état k : son point dans l'état k + 1 non réduit *)
  vers_brut : int array array;  (** pour chaque lacet, chaque point de l'état k + 1 (réduit) : son point non réduit *)
  origines : Tresses.origine array array;
  rangs : int array array;  (** point non réduit → rang dans l'état réduit, -1 s'il s'annule *)
  partenaires : int array array;  (** point non réduit → celui avec lequel il s'annule, -1 sinon *)
  places : (int * float) array array;
      (** point non réduit → (morceau du bloc, 1 à 3, ou 0 hors du bloc ; fraction régulière sur son segment) : les places réservées *)
}

let partenaires (l : Conforme.lettre) sigma =
  let brut, origines = Tresses.agit_origines l.etats.(0) sigma in
  let bg = Tresses.bigones brut in
  let origines = Array.of_list origines in
  let rangs = Array.of_list (List.map fst bg) and partenaires = Array.of_list (List.map snd bg) in
  let vers_nouveau =
    Array.mapi
      (fun li o ->
        let n = Array.length (List.nth l.etats.(0).lacets li) in
        let t = Array.make n (-1) in
        Array.iteri (fun jp -> function Tresses.Glisse j | Tresses.Tourne j -> t.(j) <- jp | Tresses.Ne _ -> ()) o;
        t)
      origines
  in
  let vers_brut =
    Array.mapi
      (fun li r ->
        let n = Array.length (List.nth l.etats.(1).lacets li) in
        let t = Array.make n (-1) in
        Array.iteri (fun jp rg -> if rg >= 0 && rg < n then t.(rg) <- jp) r;
        t)
      rangs
  in
  (* Les places réservées : sur chaque segment du bloc, les points de l'état k + 1 non réduit qui paraissent dans l'un des deux dessins
     (ceux qui restent, ceux qui vont disparaître, ceux qui vont naître ; pas ceux qui naissent et disparaissent aussitôt), régulièrement
     répartis dans l'ordre de l'axe. Fraction comptée depuis le bout gauche du segment dans l'état k + 1 (L, B, A). *)
  let i = sigma.Tresses.indice in
  let par_segment = Hashtbl.create 8 in
  List.iteri
    (fun li lacet ->
      Array.iteri
        (fun jp x ->
          let paraît = match origines.(li).(jp) with Tresses.Ne _ -> rangs.(li).(jp) >= 0 | _ -> true in
          let q = Tresses.intervalle x brut.trous in
          if paraît && i - 1 <= q && q <= i + 1 then Hashtbl.replace par_segment q ((x, li, jp) :: (try Hashtbl.find par_segment q with Not_found -> [])))
        lacet)
    brut.lacets;
  let places = Array.map (fun o -> Array.make (Array.length o) (0, 0.)) origines in
  Hashtbl.iter
    (fun q liste ->
      let tries = List.sort compare liste and n = List.length liste in
      List.iteri (fun r (_, li, jp) -> places.(li).(jp) <- (q - i + 2, float (r + 1) /. float (n + 1))) tries)
    par_segment;
  { vers_nouveau; vers_brut; origines; rangs; partenaires; places }

let milieu (a : Complex.t) (b : Complex.t) f = Complex.add a (Complex.mul { re = f; im = 0. } (Complex.sub b a))

(* Les lacets du raccord au temps s (poids : la part du raccord, de 0 à 1). *)
let lignes p ?cache ?(rencontre = 0.85) ?(valide = fun _ -> true) (l : Conforme.lettre) s poids =
  let v0 = Conforme.ligne l 0 s and v1 = Conforme.ligne l 1 s in
  let defaut_brut e li j = (Conforme.pied l e (List.nth l.etats.(e).lacets li).(j) s (if e = 0 then v0 else v1)).position in
  (* la place réservée d'un point non réduit jp, sur la ligne de l'état e (dans l'état k, le segment A–B est parcouru de A vers B :
     la fraction s'y lit depuis B, le bout gauche dans l'état k + 1) ; None hors du bloc *)
  let reservee e li jp =
    match p.places.(li).(jp) with
    | 0, _ -> None
    | m, f ->
        let v = if e = 0 then v0 else v1 in
        let f = if e = 0 && m = 2 then 1. -. f else f in
        Some (milieu v.(m - 1) v.(m) f)
  in
  let defaut e li j =
    let jp = if e = 0 then p.vers_nouveau.(li).(j) else p.vers_brut.(li).(j) in
    match reservee e li jp with Some z -> z | None -> defaut_brut e li j
  in
  (* le point de rencontre d'un pied de l'état k *)
  let rec cible_ancien li j =
    let jp = p.vers_nouveau.(li).(j) in
    let r = p.rangs.(li).(jp) in
    if r >= 0 then milieu (defaut 0 li j) (defaut 1 li r) 0.5
    else
      match p.origines.(li).(p.partenaires.(li).(jp)) with
      | Tresses.Glisse j2 | Tresses.Tourne j2 -> milieu (defaut 0 li j) (defaut 0 li j2) 0.45
      | Tresses.Ne (pere, _) -> milieu (cible_ancien li pere) (defaut 0 li j) 0.1
  in
  let cible_nouveau li r =
    let jp = p.vers_brut.(li).(r) in
    match p.origines.(li).(jp) with
    | Tresses.Glisse j | Tresses.Tourne j -> milieu (defaut 0 li j) (defaut 1 li r) 0.5
    | Tresses.Ne (pere, _) -> milieu (cible_ancien li pere) (defaut 1 li r) 0.1
  in
  let lisse u = u *. u *. (3. -. (2. *. u)) in
  (* les pieds de A–B (l'état k) et de B–A (l'état k + 1) ne bougent pas : un pied qui tourne garde sa place sur le segment (à la fraction
     t de A vers B, il est à la fraction 1 − t de B vers A, au même endroit) ; ils restent des points du segment, pas des sommets *)
  let sommets_sur m = m <> 2 in
  (* les pieds font la part [rencontre] (85 %) du chemin vers leur point de rencontre : tout à fait, deux pieds se confondraient et la ligne
     dégénérerait ; si la carte échoue quand même (ligne qui se recoupe), on recule de 30 %, cinq fois au plus *)
  (* [valide] (le film : aucun croisement entre lacets) : un dessin refusé est refait avec des pieds moins loin de la ligne *)
  let dessine depart a =
    if depart then Conforme.dessin_souple ?cache ~sommets_sur ~deplace:(fun li j z -> milieu z (cible_ancien li j) a) l ~reduction:1. 0 s
    else Conforme.dessin_souple ?cache ~sommets_sur ~deplace:(fun li r z -> milieu z (cible_nouveau li r) a) l ~reduction:1. 1 s
  in
  let rec essaie depart a fois =
    match dessine depart a with
    | lignes when fois = 0 || valide lignes -> lignes
    | _ -> essaie depart (0.7 *. a) (fois - 1)
    | exception e -> if fois = 0 then raise e else essaie depart (0.7 *. a) (fois - 1)
  in
  let depart = poids < 0.5 in
  let a = rencontre *. lisse (if depart then poids /. 0.5 else (1. -. poids) /. 0.5) in
  match essaie depart a 5 with
  | lignes when valide lignes -> lignes
  | lignes ->
      (* aucun dessin propre de ce côté (près du passage, le dessin d'arrivée peut se croiser quelle que soit la place des pieds) : on
         essaie l'autre dessin au même instant, et on le garde s'il est propre *)
      (match essaie (not depart) a 5 with autre when valide autre -> autre | _ -> lignes | exception _ -> lignes)
  | exception e -> (match essaie (not depart) a 5 with autre when valide autre -> autre | _ -> raise e | exception _ -> raise e)
