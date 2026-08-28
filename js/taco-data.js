/* ==========================================================================
   Base de dados local — Tabela TACO (Tabela Brasileira de Composição de
   Alimentos, NEPA/UNICAMP, 4ª edição).
   Valores nutricionais por 100g de parte comestível, para os alimentos mais
   consumidos no dia a dia brasileiro. Curadoria manual — não é a tabela
   completa (~600 itens), mas cobre os alimentos mais usados.
   Estrutura: { name, kcal, protein (g), carbs (g), fat (g) } — tudo por 100g.
   ========================================================================== */

window.TACO_FOODS = [
  // ---- Cereais, farinhas e massas ----
  { name: "Arroz branco cozido", kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 },
  { name: "Arroz integral cozido", kcal: 124, protein: 2.6, carbs: 25.8, fat: 1.0 },
  { name: "Aveia em flocos crua", kcal: 394, protein: 13.9, carbs: 66.6, fat: 8.5 },
  { name: "Macarrão cozido", kcal: 111, protein: 3.5, carbs: 23.0, fat: 0.8 },
  { name: "Pão francês", kcal: 300, protein: 8.0, carbs: 58.6, fat: 3.1 },
  { name: "Pão de forma integral", kcal: 253, protein: 9.4, carbs: 49.9, fat: 3.3 },
  { name: "Farinha de mandioca", kcal: 361, protein: 1.6, carbs: 87.9, fat: 0.3 },
  { name: "Farinha de trigo", kcal: 360, protein: 9.8, carbs: 75.1, fat: 1.4 },
  { name: "Tapioca (goma hidratada)", kcal: 156, protein: 0.1, carbs: 38.5, fat: 0.0 },
  { name: "Milho verde cozido", kcal: 98, protein: 3.2, carbs: 19.9, fat: 1.5 },
  { name: "Quinoa cozida", kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9 },
  { name: "Granola", kcal: 471, protein: 9.9, carbs: 63.5, fat: 20.1 },
  { name: "Cuscuz de milho cozido", kcal: 112, protein: 2.2, carbs: 25.3, fat: 0.4 },

  // ---- Leguminosas ----
  { name: "Feijão carioca cozido", kcal: 76, protein: 4.8, carbs: 13.6, fat: 0.5 },
  { name: "Feijão preto cozido", kcal: 77, protein: 4.5, carbs: 14.0, fat: 0.5 },
  { name: "Lentilha cozida", kcal: 93, protein: 6.3, carbs: 16.3, fat: 0.5 },
  { name: "Grão de bico cozido", kcal: 164, protein: 8.4, carbs: 27.4, fat: 2.6 },
  { name: "Ervilha cozida", kcal: 83, protein: 5.4, carbs: 14.5, fat: 0.4 },
  { name: "Soja cozida", kcal: 173, protein: 16.6, carbs: 9.9, fat: 9.0 },

  // ---- Tubérculos e raízes ----
  { name: "Batata inglesa cozida", kcal: 52, protein: 1.2, carbs: 11.9, fat: 0.1 },
  { name: "Batata doce cozida", kcal: 77, protein: 0.6, carbs: 18.4, fat: 0.1 },
  { name: "Mandioca cozida", kcal: 125, protein: 0.6, carbs: 30.1, fat: 0.3 },
  { name: "Batata frita (porção)", kcal: 267, protein: 3.2, carbs: 34.6, fat: 13.2 },
  { name: "Inhame cozido", kcal: 97, protein: 2.1, carbs: 23.2, fat: 0.1 },

  // ---- Carnes bovinas ----
  { name: "Carne bovina (patinho) grelhada", kcal: 219, protein: 35.9, carbs: 0.0, fat: 7.3 },
  { name: "Carne bovina (alcatra) grelhada", kcal: 163, protein: 30.0, carbs: 0.0, fat: 4.0 },
  { name: "Carne moída (acém) cozida", kcal: 212, protein: 26.0, carbs: 0.0, fat: 11.6 },
  { name: "Picanha grelhada", kcal: 289, protein: 27.0, carbs: 0.0, fat: 19.4 },
  { name: "Fígado bovino grelhado", kcal: 149, protein: 26.0, carbs: 4.3, fat: 3.5 },

  // ---- Aves ----
  { name: "Peito de frango grelhado", kcal: 159, protein: 32.0, carbs: 0.0, fat: 2.5 },
  { name: "Coxa de frango assada", kcal: 219, protein: 26.0, carbs: 0.0, fat: 12.1 },
  { name: "Frango desfiado cozido", kcal: 163, protein: 27.0, carbs: 0.0, fat: 5.5 },
  { name: "Peru (peito) assado", kcal: 135, protein: 29.0, carbs: 0.0, fat: 1.0 },

  // ---- Suínos ----
  { name: "Lombo suíno assado", kcal: 210, protein: 29.0, carbs: 0.0, fat: 10.0 },
  { name: "Bacon frito", kcal: 541, protein: 37.0, carbs: 0.0, fat: 42.0 },
  { name: "Linguiça toscana grelhada", kcal: 300, protein: 16.5, carbs: 1.0, fat: 25.0 },

  // ---- Peixes e frutos do mar ----
  { name: "Tilápia grelhada", kcal: 128, protein: 26.2, carbs: 0.0, fat: 2.2 },
  { name: "Salmão grelhado", kcal: 231, protein: 25.0, carbs: 0.0, fat: 14.0 },
  { name: "Atum em água (lata)", kcal: 116, protein: 25.9, carbs: 0.0, fat: 1.0 },
  { name: "Sardinha em óleo (lata)", kcal: 208, protein: 24.6, carbs: 0.0, fat: 11.5 },
  { name: "Camarão cozido", kcal: 90, protein: 18.9, carbs: 0.0, fat: 1.1 },

  // ---- Ovos e laticínios ----
  { name: "Ovo de galinha cozido", kcal: 146, protein: 13.3, carbs: 0.6, fat: 9.5 },
  { name: "Ovo de galinha frito", kcal: 197, protein: 15.6, carbs: 0.6, fat: 15.0 },
  { name: "Leite integral", kcal: 61, protein: 2.9, carbs: 4.3, fat: 3.2 },
  { name: "Leite desnatado", kcal: 35, protein: 3.4, carbs: 4.9, fat: 0.2 },
  { name: "Iogurte natural integral", kcal: 51, protein: 4.1, carbs: 1.9, fat: 3.0 },
  { name: "Queijo minas frescal", kcal: 264, protein: 17.4, carbs: 3.2, fat: 20.2 },
  { name: "Queijo muçarela", kcal: 330, protein: 22.6, carbs: 3.0, fat: 25.2 },
  { name: "Requeijão cremoso", kcal: 257, protein: 9.6, carbs: 2.7, fat: 23.3 },
  { name: "Whey protein (pó)", kcal: 373, protein: 78.0, carbs: 6.0, fat: 5.0 },

  // ---- Frutas ----
  { name: "Banana prata", kcal: 98, protein: 1.3, carbs: 26.0, fat: 0.1 },
  { name: "Maçã com casca", kcal: 56, protein: 0.3, carbs: 15.2, fat: 0.0 },
  { name: "Laranja pera", kcal: 37, protein: 1.0, carbs: 8.9, fat: 0.1 },
  { name: "Mamão papaia", kcal: 40, protein: 0.5, carbs: 10.4, fat: 0.1 },
  { name: "Abacate", kcal: 96, protein: 1.2, carbs: 6.0, fat: 8.4 },
  { name: "Manga", kcal: 64, protein: 0.4, carbs: 16.7, fat: 0.2 },
  { name: "Uva", kcal: 53, protein: 0.7, carbs: 13.3, fat: 0.2 },
  { name: "Abacaxi", kcal: 48, protein: 0.9, carbs: 12.3, fat: 0.1 },
  { name: "Melancia", kcal: 33, protein: 0.9, carbs: 8.1, fat: 0.0 },
  { name: "Morango", kcal: 30, protein: 0.9, carbs: 6.8, fat: 0.3 },

  // ---- Verduras e legumes ----
  { name: "Alface", kcal: 15, protein: 1.3, carbs: 2.9, fat: 0.2 },
  { name: "Tomate", kcal: 15, protein: 1.1, carbs: 3.1, fat: 0.2 },
  { name: "Cenoura crua", kcal: 34, protein: 1.3, carbs: 7.7, fat: 0.2 },
  { name: "Brócolis cozido", kcal: 25, protein: 2.1, carbs: 4.4, fat: 0.5 },
  { name: "Couve refogada", kcal: 62, protein: 1.4, carbs: 2.9, fat: 4.9 },
  { name: "Abobrinha cozida", kcal: 19, protein: 1.2, carbs: 4.1, fat: 0.2 },
  { name: "Pepino", kcal: 10, protein: 0.9, carbs: 1.6, fat: 0.1 },
  { name: "Cebola crua", kcal: 39, protein: 1.7, carbs: 8.9, fat: 0.1 },
  { name: "Beterraba cozida", kcal: 32, protein: 1.3, carbs: 6.8, fat: 0.1 },
  { name: "Repolho cru", kcal: 24, protein: 1.2, carbs: 5.2, fat: 0.2 },

  // ---- Oleaginosas e sementes ----
  { name: "Castanha do Pará", kcal: 643, protein: 14.5, carbs: 12.8, fat: 63.5 },
  { name: "Amendoim torrado", kcal: 606, protein: 27.2, carbs: 20.3, fat: 43.9 },
  { name: "Amêndoa", kcal: 581, protein: 21.1, carbs: 19.5, fat: 49.9 },
  { name: "Pasta de amendoim", kcal: 588, protein: 25.0, carbs: 20.0, fat: 48.0 },
  { name: "Chia (semente)", kcal: 486, protein: 16.5, carbs: 42.1, fat: 30.7 },

  // ---- Óleos e gorduras ----
  { name: "Azeite de oliva", kcal: 884, protein: 0.0, carbs: 0.0, fat: 100.0 },
  { name: "Óleo de soja", kcal: 884, protein: 0.0, carbs: 0.0, fat: 100.0 },
  { name: "Manteiga", kcal: 726, protein: 0.4, carbs: 0.1, fat: 82.4 },

  // ---- Doces e diversos ----
  { name: "Açúcar refinado", kcal: 387, protein: 0.0, carbs: 99.8, fat: 0.0 },
  { name: "Mel de abelha", kcal: 309, protein: 0.4, carbs: 84.0, fat: 0.0 },
  { name: "Chocolate ao leite", kcal: 540, protein: 7.3, carbs: 58.0, fat: 31.4 },
  { name: "Refrigerante de cola", kcal: 42, protein: 0.0, carbs: 10.8, fat: 0.0 },

  // ---- Pratos comuns / preparações ----
  { name: "Feijoada (porção)", kcal: 128, protein: 8.8, carbs: 9.0, fat: 6.5 },
  { name: "Lasanha à bolonhesa", kcal: 154, protein: 8.0, carbs: 15.0, fat: 6.8 },
  { name: "Pizza de muçarela (fatia)", kcal: 266, protein: 11.0, carbs: 33.0, fat: 10.0 },
  { name: "Coxinha de frango", kcal: 291, protein: 8.5, carbs: 28.0, fat: 16.5 },
  { name: "Pão de queijo", kcal: 364, protein: 7.5, carbs: 33.0, fat: 22.0 },
  { name: "Vitamina de banana (leite)", kcal: 85, protein: 2.6, carbs: 15.5, fat: 1.7 }
];
