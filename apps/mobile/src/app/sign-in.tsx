import { View } from "react-native";
import { Screen, Wordmark } from "@/components/ui";
import { SignInForm } from "@/features/sign-in-form";

export default function SignInScreen() {
  return (
    <Screen>
      <Wordmark />
      <View style={{ flex: 1, justifyContent: "center", paddingBottom: 48 }}>
        <SignInForm />
      </View>
    </Screen>
  );
}
