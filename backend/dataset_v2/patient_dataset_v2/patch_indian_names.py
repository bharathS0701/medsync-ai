import json
import random

random.seed(11)

MALE_FIRST = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Krishna",
    "Ishaan", "Rohan", "Karthik", "Naveen", "Suresh", "Ramesh", "Manoj", "Vijay",
    "Anand", "Deepak", "Rajesh", "Sanjay", "Amit", "Ravi", "Prakash", "Kiran",
    "Arun", "Balaji", "Gopal", "Harish", "Jayant", "Mahesh", "Nikhil",
    "Pradeep", "Rahul", "Sandeep", "Tarun", "Uday", "Vikram", "Yash", "Abhishek",
    "Ganesh", "Hari", "Kishore", "Lakshman", "Mohan", "Narayan", "Om", "Pranav",
    "Raghav", "Siddharth", "Varun", "Ajay", "Bhaskar", "Chandran", "Dinesh",
    "Elangovan", "Gurpreet", "Harpreet", "Jaideep", "Rakesh", "Sunil", "Vinod",
    "Ashok", "Girish", "Madhav", "Nitin", "Pankaj", "Ramesh", "Satish", "Vivek",
]
FEMALE_FIRST = [
    "Saanvi", "Ananya", "Diya", "Aadhya", "Kavya", "Meera", "Priya", "Sneha",
    "Divya", "Pooja", "Anjali", "Neha", "Shreya", "Swati", "Nisha", "Lakshmi",
    "Kavitha", "Radha", "Sunita", "Geeta", "Rekha", "Usha", "Vidya", "Yamini",
    "Aishwarya", "Bhavya", "Chitra", "Deepika", "Esha", "Gayatri",
    "Harini", "Indira", "Jyothi", "Kalpana", "Leela", "Malini", "Nandini",
    "Padma", "Rani", "Sarita", "Tanvi", "Uma", "Vandana", "Yashoda",
    "Arundhati", "Bharathi", "Chandrika", "Devika", "Gauri", "Hema", "Ishita",
    "Jaya", "Kiranmayi", "Lalitha", "Manisha", "Nirmala", "Pallavi", "Ramya",
    "Sarika", "Tripti", "Urvashi", "Vaishnavi", "Yogita", "Zoya", "Shalini",
]
SURNAMES = [
    "Sharma", "Verma", "Gupta", "Iyer", "Iyengar", "Nair", "Menon", "Pillai",
    "Reddy", "Rao", "Naidu", "Chowdary", "Krishnan", "Subramaniam", "Raman",
    "Patel", "Shah", "Mehta", "Desai", "Trivedi", "Joshi", "Kulkarni", "Deshmukh",
    "Pawar", "Singh", "Kumar", "Yadav", "Chauhan", "Rathore", "Tiwari", "Mishra",
    "Pandey", "Dubey", "Chatterjee", "Banerjee", "Mukherjee", "Ghosh", "Das",
    "Sengupta", "Bose", "Bhattacharya", "Gowda", "Hegde", "Shetty", "Kamath",
    "Bhat", "Prabhu", "Karthikeyan", "Chandrasekaran",
    "Venkatesan", "Balasubramaniam", "Ramanathan", "Natarajan", "Selvam",
    "Kaur", "Gill", "Sandhu", "Dhillon", "Bajwa", "Sekhon", "Agarwal", "Jain",
]

used_first_pairs = set()


def indian_name(gender):
    if gender == "Male":
        first = random.choice(MALE_FIRST)
    elif gender == "Female":
        first = random.choice(FEMALE_FIRST)
    else:
        first = random.choice(MALE_FIRST + FEMALE_FIRST)
    last = random.choice(SURNAMES)
    return first, last


with open("/home/claude/patients.json") as f:
    patients = json.load(f)

for i, p in enumerate(patients):
    gender = p["personal_info"]["gender"]
    first, last = indian_name(gender)
    p["personal_info"]["first_name"] = first
    p["personal_info"]["last_name"] = last
    p["personal_info"]["email"] = f"{first.lower()}.{last.lower()}{i+1}@example.in"
    # also fix emergency contact + doctor-ish names lightly (keep simple: just emergency contact)
    ec_gender = random.choice(["Male", "Female"])
    ec_first, ec_last = indian_name(ec_gender)
    p["personal_info"]["emergency_contact"]["name"] = f"{ec_first} {ec_last}"

with open("/home/claude/patients.json", "w") as f:
    json.dump(patients, f, indent=2)

print("Patched names for", len(patients), "patients.")
print(json.dumps(patients[10]["personal_info"], indent=2))
