(* Les bissectrices des angles obtus (banc d'essai, 2026-12-01, idée de l'utilisateur, après l'échec des rayons réguliers) : avant de dessiner une
   image d'un film de la triangulation, chaque triangle de l'éventail d'un trou dont l'angle au trou dépasse 90° est coupé par la bissectrice de
   cet angle, jusqu'au côté opposé ; les lacets gagnent un point sur la nouvelle arête (leur forme ne change pas), puis sont tendus, seulement sur
   les arêtes qui passent à moins de trois écarts d'un trou (arête par arête : la tension garde l'ordre des points sur chaque arête), sans
   qu'un point s'éloigne de plus de deux écarts de sa place d'après les coupes. Le dessin
   seulement : le film continue sur son maillage. *)

open Triangulation

let longueur_de (a : point) (b : point) = Float.hypot (b.x -. a.x) (b.y -. a.y)

let distance_segment (a : point) (b : point) (c : point) =
  let abx = b.x -. a.x and aby = b.y -. a.y in
  let l2 = Float.max ((abx *. abx) +. (aby *. aby)) 1e-12 in
  let u = Float.min 1. (Float.max 0. ((((c.x -. a.x) *. abx) +. ((c.y -. a.y) *. aby)) /. l2)) in
  longueur_de { x = a.x +. (u *. abx); y = a.y +. (u *. aby) } c

(* Coupe le côté (u, v) au point m : les triangles (h, u, v) et (w, u, v) deviennent (h, u, m), (h, m, v) et (w, u, m), (w, m, v). Les courbes
   gagnent un point sur h–m et w–m là où elles traversent ces triangles, et leurs points sur (u, v) passent sur (u, m) ou (m, v). La forme des
   courbes ne change pas. *)
let coupe_cote m courbes u v (pm : point) =
  let pos = m.Maillage.pos in
  let e = Arete.v u v in
  let bordants = List.filter (fun t -> List.mem e (Triangle.aretes t)) (Maillage.triangles m) in
  let im = Array.length pos in
  let pos' = Array.append pos [| pm |] in
  let triangles =
    List.concat_map
      (fun t ->
        if List.mem t bordants then (let o = Triangle.oppose t e in [ Triangle.v o u im; Triangle.v o im v ]) else [ t ])
      (Maillage.triangles m)
  in
  let m' = Maillage.cree pos' triangles in
  let position n = Maillage.position m n in
  let sur_triangle t = function Sommet s -> let a, b, c = (t : Triangle.t :> int * int * int) in s = a || s = b || s = c | Sur_arete (f, _) -> List.mem f (Triangle.aretes t) in
  (* le point d'une arête (a, b) rangée, à la position p *)
  let sur a b (p : point) =
    let ar = Arete.v a b in
    let x, y = (ar :> int * int) in
    Sur_arete (ar, longueur_de pos'.(x) p /. longueur_de pos'.(x) pos'.(y))
  in
  let coupe_segment (p1 : point) (p2 : point) (a : point) (b : point) =
    let d1x = p2.x -. p1.x and d1y = p2.y -. p1.y and d2x = b.x -. a.x and d2y = b.y -. a.y in
    let den = (d1x *. d2y) -. (d1y *. d2x) in
    if Float.abs den < 1e-12 then None
    else begin
      let wx = a.x -. p1.x and wy = a.y -. p1.y in
      let t = ((wx *. d2y) -. (wy *. d2x)) /. den and s = ((wx *. d1y) -. (wy *. d1x)) /. den in
      if t > 0. && t < 1. && s > 0. && s < 1. then Some { x = p1.x +. (t *. d1x); y = p1.y +. (t *. d1y) } else None
    end
  in
  let remappe = function
    | Sur_arete (f, _) as n when f = e ->
        let p = position n in
        if longueur_de pos.(u) p <= longueur_de pos.(u) pm then sur u im p else sur im v p
    | n -> n
  in
  let traite courbe =
    let rec va = function
      | n1 :: (n2 :: _ as reste) ->
          let ajouts =
            List.filter_map
              (fun t ->
                if sur_triangle t n1 && sur_triangle t n2 then begin
                  let o = Triangle.oppose t e in
                  Option.map (fun p -> sur o im p) (coupe_segment (position n1) (position n2) pos.(o) pm)
                end
                else None)
              bordants
          in
          (remappe n1 :: ajouts) @ va reste
      | [ n ] -> [ remappe n ]
      | [] -> []
    in
    va courbe
  in
  (m', List.map traite courbes)

(* Le film aux angles obtus des éventails des trous coupés par leurs bissectrices, lacets tendus [passes] fois près des trous. *)
let applique ?(passes = 30) ?(immobile = 0.02) (film : Film.t) ecart =
  let m = ref film.Film.maillage and courbes = ref film.Film.courbes in
  Array.iter
    (fun h ->
      let encore = ref true and tours = ref 0 in
      while !encore && !tours < 40 do
        incr tours;
        let pos = !m.Maillage.pos in
        let pire =
          List.fold_left
            (fun acc t ->
              let a, b, c = (t : Triangle.t :> int * int * int) in
              if a <> h && b <> h && c <> h then acc
              else begin
                let u, v = if a = h then (b, c) else if b = h then (a, c) else (a, b) in
                let du = Geometrie.(pos.(u) -: pos.(h)) and dv = Geometrie.(pos.(v) -: pos.(h)) in
                let ang = Float.abs (Float.atan2 (croix du dv) ((du.x *. dv.x) +. (du.y *. dv.y))) in
                (* pas de coupe dont le pied tomberait à moins d'un écart d'un bout du côté (u, v) : elle ferait un triangle effilé, que les
                   lacets traversent presque parallèlement à ses longs côtés, et la tension les y ferait glisser au loin (le 2026-12-01, sur
                   1 -2 1 -2 1 -2 3 -1 2 3 1 1 2 3, des lacets partaient vers le bord quand les deux trous qui se croisent se touchaient presque) *)
                let lu = longueur_de pos.(h) pos.(u) and lv = longueur_de pos.(h) pos.(v) in
                let cote = longueur_de pos.(u) pos.(v) in
                let pied_u = cote *. lu /. (lu +. lv) in
                if pied_u < ecart || cote -. pied_u < ecart then acc
                else match acc with Some (g, _, _) when g >= ang -> acc | _ -> Some (ang, u, v)
              end)
            None (Maillage.triangles !m)
        in
        match pire with
        | Some (ang, u, v) when ang > 0.5 *. Float.pi +. 1e-6 ->
            (* le pied de la bissectrice sur le côté (u, v) : à la fraction |hu| / (|hu| + |hv|) depuis u *)
            let ph = pos.(h) and pu = pos.(u) and pv = pos.(v) in
            let lu = longueur_de ph pu and lv = longueur_de ph pv in
            let f = lu /. (lu +. lv) in
            let pm = { x = pu.x +. (f *. (pv.x -. pu.x)); y = pu.y +. (f *. (pv.y -. pu.y)) } in
            let m', c' = coupe_cote !m !courbes u v pm in
            m := m';
            courbes := c'
        | _ -> encore := false
      done)
    film.Film.trous;
  let trous = Array.map (fun s -> !m.Maillage.pos.(s)) film.Film.trous in
  (* les arêtes qui passent à moins de trois écarts d'un trou (le maillage ne change plus pendant la tension) *)
  let proches = Hashtbl.create 64 in
  let pos = !m.Maillage.pos in
  List.iter (fun t -> List.iter (fun e ->
      let u, v = (e : Arete.t :> int * int) in
      if Array.exists (fun t -> distance_segment pos.(u) pos.(v) t < 3. *. ecart) trous then Hashtbl.replace proches e ())
    (Triangle.aretes t)) (Maillage.triangles !m);
  let proche e = Hashtbl.mem proches e in
  (* la tension, arête par arête (tous les points d'une arête tendus, ou aucun : l'ordre des points est gardé, sans croisement), sur les
     arêtes qui passent à moins de trois écarts d'un trou, et seulement si aucun de leurs points ne s'éloigne de plus de deux écarts de sa
     place d'après les coupes (avant le 2026-12-01 : sans cette borne, sur une longue arête issue d'un trou, les points loin du trou
     glissaient jusqu'au bord, leurs voisins des autres arêtes restant en place) *)
  let depart = { film with Film.maillage = !m; courbes = !courbes } in
  let place n = Maillage.position !m n in
  let rec tend n f =
    if n = 0 then f
    else begin
      (* seules les arêtes proches sont tendues (les autres points ne bougent pas) *)
      let g = Film.tend ~aretes:proche f 0.3 ecart in
      let trop_loin = Hashtbl.create 16 in
      List.iter2 (List.iter2 (fun d b -> match b with
        | Sur_arete (e, _) when proche e && Geometrie.norme Geometrie.(place b -: place d) > 2. *. ecart -> Hashtbl.replace trop_loin e ()
        | _ -> ())) depart.Film.courbes g.Film.courbes;
      let courbes = List.map2 (List.map2 (fun a b -> match b with Sur_arete (e, _) when Hashtbl.mem trop_loin e -> a | _ -> b)) f.Film.courbes g.Film.courbes in
      (* plus aucun point ne bouge de plus de [immobile] : la suite ne changerait le dessin que de quelques dixièmes de pixel *)
      let bouge = ref false in
      List.iter2 (List.iter2 (fun a b -> if (not !bouge) && a != b && Geometrie.norme Geometrie.(place a -: place b) > immobile then bouge := true)) f.Film.courbes courbes;
      if !bouge then tend (n - 1) { g with Film.courbes } else { g with Film.courbes }
    end
  in
  tend passes depart
