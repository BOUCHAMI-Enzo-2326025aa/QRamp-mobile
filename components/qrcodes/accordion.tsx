import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

type AccordionProps = {
  title: string;
  children: React.ReactNode;
};

export default function Accordion({ title, children }: AccordionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setIsOpen((prev) => !prev)}
      >
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.icon}>{isOpen ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {isOpen ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 8,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#f9f9f9",
    padding: 15,
  },
  title: {
    fontWeight: "bold",
    color: "#333",
  },
  icon: {
    color: "#888",
  },
  content: {
    padding: 15,
    backgroundColor: "white",
  },
});
