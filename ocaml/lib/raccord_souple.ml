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
  { vers_nouveau; vers_brut; origines; rangs; partenaires }

let milieu (a : Complex.t) (b : Complex.t) f = Complex.add a (Complex.mul { re = f; im = 0. } (Complex.sub b a))

(* Les lacets du raccord au temps s (poids : la part du raccord, de 0 à 1). *)
let lignes p ?cache ?(rencontre = 0.85) (l : Conforme.lettre) s poids =
  let v0 = Conforme.ligne l 0 s and v1 = Conforme.ligne l 1 s in
  let defaut e li j = (Conforme.pied l e (List.nth l.etats.(e).lacets li).(j) s (if e = 0 then v0 else v1)).position in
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
  let rec essaie a fois =
    try
      if poids < 0.5 then Conforme.dessin_souple ?cache ~sommets_sur ~deplace:(fun li j z -> milieu z (cible_ancien li j) a) l ~reduction:1. 0 s
      else Conforme.dessin_souple ?cache ~sommets_sur ~deplace:(fun li r z -> milieu z (cible_nouveau li r) a) l ~reduction:1. 1 s
    with e -> if fois = 0 then raise e else essaie (0.7 *. a) (fois - 1)
  in
  essaie (rencontre *. lisse (if poids < 0.5 then poids /. 0.5 else (1. -. poids) /. 0.5)) 5
