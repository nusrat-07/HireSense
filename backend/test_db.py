
from sqlalchemy import text
from database import engine

try:
    with engine.connect() as connection:
        result = connection.execute(
            text("SELECT DATABASE()")
        )

        print("Database connection successful!")
        print("Connected database:", result.scalar())

        tables = connection.execute(
            text("SHOW TABLES")
        ).fetchall()

        print("Total tables:", len(tables))

        for table in tables:
            print("-", table[0])

except Exception as error:
    print("Database connection failed!")
    print(error)
