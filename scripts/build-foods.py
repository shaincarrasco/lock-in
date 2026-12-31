"""Builds the food tables from USDA SR28 (public domain).

usage: python3 scripts/build-foods.py path/to/usdanlrs28.sql3
SQLite copy: https://github.com/galanakis/usdanl-sr28-sqlite
Writes src/data/common-foods.json (curated, friendly names and portions)
and public/data/usda.json (every food, loaded only when someone searches).
"""
import json, sqlite3, sys

DB = sqlite3.connect(sys.argv[1])
DB.text_factory = lambda b: b.decode('latin-1')
# Order must match NUTRIENTS in src/data/nutrients.ts
NUTR = [208,203,205,204,291,269,606,307,320,401,328,323,430,404,405,406,410,415,435,418,421,301,303,304,305,306,309,312,315,317]

# friendly name | extra search words | USDA number or description pattern | portion label | grams
CURATED = """
Chicken breast, cooked|grilled chicken|5064|6 oz|170
Chicken thigh, cooked|dark meat|Chicken, broilers or fryers, thigh, meat only, cooked, roasted|4 oz|113
Turkey breast, cooked||5220|4 oz|113
Ground turkey, cooked|turkey burger|Ground turkey, cooked|4 oz|113
Ground beef 90%, cooked|burger patty lean|23563|4 oz|113
Ground beef 80%, cooked|burger patty|Beef, ground, 80% lean meat / 20% fat, patty, cooked, broiled|4 oz|113
Steak, sirloin, cooked|beef steak|Beef, top sirloin, steak, separable lean only, trimmed to 1/8" fat, all grades, cooked, broiled|6 oz|170
Steak, ribeye, cooked|beef steak|13952|6 oz|170
Pork chop, cooked||Pork, fresh, loin, whole, separable lean only, cooked, broiled|1 chop|145
Bacon|breakfast|Pork, cured, bacon, cooked, baked|2 slices|16
Salmon, cooked|fish atlantic|Fish, salmon, Atlantic, farmed, cooked, dry heat|1 fillet|170
Tuna, canned in water|fish|Fish, tuna, light, canned in water, drained solids|1 can|142
Shrimp, cooked|seafood|Crustaceans, shrimp, cooked|4 oz|113
Cod, cooked|white fish|Fish, cod, Atlantic, cooked, dry heat|1 fillet|180
Tilapia, cooked|white fish|Fish, tilapia, cooked, dry heat|1 fillet|87
Eggs, scrambled|breakfast|Egg, whole, cooked, scrambled|2 eggs|122
Egg, fried|breakfast|1128|1 egg|46
Egg, boiled|hard|Egg, whole, cooked, hard-boiled|1 egg|50
Egg whites||Egg, white, raw, fresh|3 whites|99
Tofu, firm|soy|Tofu, raw, firm, prepared with calcium sulfate|half block|126
Tempeh|soy|Tempeh|1 cup|166
Black beans|legume|16015|1 cup|172
Chickpeas|garbanzo legume|Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt|1 cup|164
Kidney beans|legume|Beans, kidney, red, mature seeds, cooked, boiled, without salt|1 cup|177
Pinto beans|legume|Beans, pinto, mature seeds, cooked, boiled, without salt|1 cup|171
Lentils, cooked|legume dal|Lentils, mature seeds, cooked, boiled, without salt|1 cup|198
Edamame|soy|Edamame, frozen, prepared|1 cup|155
Hummus|dip|16158|1/4 cup|62
White rice, cooked|jasmine basmati|Rice, white, long-grain, regular, enriched, cooked|1 cup|158
Brown rice, cooked||Rice, brown, long-grain, cooked|1 cup|202
Quinoa, cooked||Quinoa, cooked|1 cup|185
Pasta, cooked|spaghetti noodles penne|Pasta, cooked, enriched, without added salt|1 cup|140
Oatmeal, cooked|oats porridge breakfast|Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt|1 cup|234
Oats, dry|rolled overnight|Cereals, oats, regular and quick, not fortified, dry|1/2 cup|40
Granola|cereal breakfast|Cereals ready-to-eat, granola, homemade|1/2 cup|61
Cheerios|cereal breakfast|Cereals ready-to-eat, GENERAL MILLS, CHEERIOS|1 cup|28
Bread, whole wheat|toast|18075|1 slice|32
Bread, white|toast|Bread, white, commercially prepared (includes soft bread crumbs)|1 slice|29
Bread, sourdough|toast french|Bread, french or vienna (includes sourdough)|1 slice|64
Bagel|breakfast|Bagels, plain, enriched, with calcium propionate (includes onion, poppy, sesame)|1 bagel|105
English muffin|breakfast|English muffins, plain, enriched, with ca prop (includes sourdough)|1 muffin|57
Tortilla, flour|wrap|Tortillas, ready-to-bake or -fry, flour, refrigerated|1 tortilla|49
Tortilla, corn|taco|18363|2 tortillas|48
Pancakes|breakfast|Pancakes, plain, prepared from recipe|2 pancakes|76
Potato, baked||Potatoes, baked, flesh and skin, without salt|1 medium|173
Sweet potato, baked|yam|Sweet potato, cooked, baked in skin, flesh, without salt|1 medium|114
Mashed potatoes||Potatoes, mashed, home-prepared, whole milk and butter added|1 cup|210
French fries|fast food|Fast foods, potato, french fried in vegetable oil|1 medium|117
Banana|fruit|9040|1 medium|118
Apple|fruit|Apples, raw, with skin|1 medium|182
Orange|fruit|Oranges, raw, all commercial varieties|1 medium|131
Strawberries|fruit berries|Strawberries, raw|1 cup|152
Blueberries|fruit berries|Blueberries, raw|1 cup|148
Raspberries|fruit berries|Raspberries, raw|1 cup|123
Grapes|fruit|Grapes, red or green (European type, such as Thompson seedless), raw|1 cup|151
Mango|fruit|Mangos, raw|1 cup|165
Pineapple|fruit|Pineapple, raw, all varieties|1 cup|165
Watermelon|fruit|Watermelon, raw|1 cup|152
Kiwi|fruit|Kiwifruit, green, raw|1 fruit|69
Peach|fruit|Peaches, yellow, raw|1 medium|150
Avocado|guacamole|9037|half|100
Dates|fruit medjool|Dates, medjool|2 dates|48
Raisins|dried fruit|Raisins, seedless|small box|43
Broccoli, cooked|vegetable|Broccoli, cooked, boiled, drained, without salt|1 cup|156
Spinach, raw|vegetable salad greens|Spinach, raw|2 cups|60
Spinach, cooked|vegetable greens|Spinach, cooked, boiled, drained, without salt|1 cup|180
Kale, raw|vegetable salad greens|Kale, raw|2 cups|42
Lettuce, romaine|vegetable salad greens|Lettuce, cos or romaine, raw|2 cups|94
Carrots|vegetable|Carrots, raw|1 medium|61
Bell pepper, red|vegetable|Peppers, sweet, red, raw|1 medium|119
Tomato|vegetable|Tomatoes, red, ripe, raw, year round average|1 medium|123
Cucumber|vegetable|Cucumber, with peel, raw|1 cup|104
Onion|vegetable|Onions, raw|1/2 cup|80
Mushrooms|vegetable|Mushrooms, white, raw|1 cup|70
Green beans, cooked|vegetable|Beans, snap, green, cooked, boiled, drained, without salt|1 cup|125
Asparagus, cooked|vegetable|Asparagus, cooked, boiled, drained|1 cup|180
Brussels sprouts, cooked|vegetable|Brussels sprouts, cooked, boiled, drained, without salt|1 cup|156
Cauliflower, cooked|vegetable|Cauliflower, cooked, boiled, drained, without salt|1 cup|124
Zucchini, cooked|vegetable squash|Squash, summer, zucchini, includes skin, cooked, boiled, drained, without salt|1 cup|180
Corn, cooked|vegetable|Corn, sweet, yellow, cooked, boiled, drained, without salt|1 ear|103
Peas, cooked|vegetable|Peas, green, cooked, boiled, drained, without salt|1 cup|160
Greek yogurt, nonfat|breakfast protein|1256|1 container|170
Greek yogurt, whole|breakfast protein|1293|1 container|170
Yogurt, plain|breakfast|Yogurt, plain, low fat, 12 grams protein per 8 ounce|1 cup|245
Cottage cheese, 2%|protein|Cheese, cottage, lowfat, 2% milkfat|1 cup|226
Milk, whole|dairy drink|Milk, whole, 3.25% milkfat, with added vitamin D|1 cup|244
Milk, 2%|dairy drink|Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D|1 cup|244
Milk, skim|dairy drink nonfat|Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)|1 cup|245
Almond milk|drink|Beverages, almond milk, unsweetened, shelf stable|1 cup|262
Cheddar cheese|dairy|Cheese, cheddar|1 slice|28
Mozzarella cheese|dairy|Cheese, mozzarella, part skim milk|1 oz|28
Butter|spread fat|Butter, salted|1 tbsp|14
Cream cheese|spread|Cheese, cream|2 tbsp|29
Whey protein powder|shake supplement|14066|1 scoop|32
Whey isolate powder|shake supplement|14058|1 scoop|30
Almonds|nuts snack|12061|1 oz|28
Walnuts|nuts snack|Nuts, walnuts, english|1 oz|28
Cashews|nuts snack|Nuts, cashew nuts, dry roasted, without salt added|1 oz|28
Peanuts|nuts snack|Peanuts, all types, dry-roasted, without salt|1 oz|28
Mixed nuts|snack trail mix|Nuts, mixed nuts, dry roasted, with peanuts, without salt added|1 oz|28
Peanut butter|spread|Peanut butter, smooth style, with salt|2 tbsp|32
Almond butter|spread|Nuts, almond butter, plain, without salt added|2 tbsp|32
Chia seeds||Seeds, chia seeds, dried|1 oz|28
Olive oil|fat|Oil, olive, salad or cooking|1 tbsp|14
Mayonnaise|condiment|Salad dressing, mayonnaise, regular|1 tbsp|14
Ketchup|condiment|Catsup|1 tbsp|17
Ranch dressing|condiment salad|Salad dressing, ranch dressing, regular|2 tbsp|30
Honey|sweet|Honey|1 tbsp|21
Maple syrup|sweet|Syrups, maple|1 tbsp|20
Dark chocolate|sweet snack|Chocolate, dark, 70-85% cacao solids|1 oz|28
Ice cream, vanilla|dessert sweet|Ice creams, vanilla|1 cup|132
Cookie, chocolate chip|dessert sweet|Cookies, chocolate chip, commercially prepared, regular, higher fat, enriched|1 cookie|16
Doughnut|dessert sweet donut|Doughnuts, yeast-leavened, glazed, enriched (includes honey buns)|1 medium|64
Potato chips|snack|Snacks, potato chips, plain, salted|1 oz|28
Tortilla chips|snack nachos|Snacks, tortilla chips, plain, white corn, salted|1 oz|28
Popcorn|snack|Snacks, popcorn, air-popped|3 cups|24
Pretzels|snack|Snacks, pretzels, hard, plain, salted|1 oz|28
Coffee, black|drink|Beverages, coffee, brewed, prepared with tap water|1 cup|237
Orange juice|drink|9206|1 cup|248
Cola|soda drink coke|Beverages, carbonated, cola, regular|1 can|368
Beer|alcohol drink|Alcoholic beverage, beer, regular, all|1 can|356
Pizza, cheese|fast food slice|Pizza, cheese topping, regular crust, frozen, cooked|1 slice|107
Pizza, pepperoni|fast food slice|Fast Food, Pizza Chain, 14" pizza, pepperoni topping, regular crust|1 slice|111
Cheeseburger|fast food|Fast foods, cheeseburger; single, regular patty, with condiments|1 burger|127
Bean burrito|fast food mexican|21060|1 burrito|109
Beef and bean burrito|fast food mexican|22917|1 burrito|142
Mac and cheese|pasta|Macaroni and cheese, canned entree|1 cup|244
Turkey deli slices|sandwich lunch meat|7081|3 oz|85
Ham, sliced|sandwich lunch meat|Ham, sliced, regular (approximately 11% fat)|3 oz|85
"""

def nut(ndb):
    d = dict(DB.execute("select Nutr_No,Nutr_Val from NUT_DATA where NDB_No=?", (ndb,)))
    return [None if n not in d else round(d[n], 1 if d[n] >= 10 else 3) for n in NUTR]

def main():
    out = []
    for line in CURATED.strip().splitlines():
        name, extra, ref, label, g = line.split("|")
        if ref.isdigit():
            row = DB.execute("select NDB_No,Long_Desc from FOOD_DES where NDB_No=?", (int(ref),)).fetchone()
        else:
            row = DB.execute("select NDB_No,Long_Desc from FOOD_DES where Long_Desc=?", (ref,)).fetchone() or \
                  DB.execute("select NDB_No,Long_Desc from FOOD_DES where Long_Desc like ? order by length(Long_Desc) limit 1", (ref + "%",)).fetchone()
        if not row:
            print("MISSING", name, "->", ref); continue
        if not ref.isdigit() and row[1] != ref: print("fuzzy", name, "->", row[1])
        out.append([f"u{row[0]}", name, extra, label, int(g), nut(row[0])])
    json.dump(out, open("src/data/common-foods.json", "w"), separators=(",", ":"))
    have = {r[0] for r in out}
    allf = []
    for ndb, desc in DB.execute("select NDB_No,Long_Desc from FOOD_DES where FdGrp_Cd!=300 order by NDB_No").fetchall():
        if f"u{ndb}" in have: continue
        p = DB.execute("select Amount,Msre_Desc,Gm_Wgt from WEIGHT where NDB_No=? order by Seq limit 1", (ndb,)).fetchone()
        label, g = (f"{p[0]:g} {p[1]}", round(p[2], 1)) if p else ("100 g", 100)
        allf.append([f"u{ndb}", desc, "", label, g, nut(ndb)])
    json.dump(allf, open("public/data/usda.json", "w"), separators=(",", ":"))
    print(len(out), "common,", len(allf), "full")

main()
